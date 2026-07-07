package ro.customslink.document_service.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Base64;
import java.util.List;

/**
 * Comunicare cu Google Gemini API.
 *
 * PASUL 1 (un singur apel per dosar): toate documentele unui dosar se trimit
 * intr-UN SINGUR request multimodal, iar Gemini returneaza un singur JSON cu
 *   { "extractedFields": {...}, "briefingText": "..." }
 *
 * Metoda care face asta — analyzeShipmentBundle(...) — o adaugi tu (vezi mesajul).
 * Helperele de mai jos (call, buildGenerationConfig, guessMime) sunt folosite de ea.
 */
@Service
public class GeminiService {

    private static final Logger log = LoggerFactory.getLogger(GeminiService.class);

    private static final int MAX_OUTPUT_TOKENS = 16384;

    private final RestTemplate restTemplate = new RestTemplate();
    private final ObjectMapper mapper = new ObjectMapper();

    @Value("${gemini.api-key}")
    private String apiKey;

    @Value("${gemini.model:gemini-2.5-flash}")
    private String model;

    /**
     * UN SINGUR apel: trimite toate documentele dosarului si cere inapoi
     * un singur JSON cu { "extractedFields": {...}, "briefingText": "..." }.
     */
    public String analyzeShipmentBundle(List<Path> files, List<String> types) {
        try {
            ObjectNode root = mapper.createObjectNode();
            ArrayNode contents = mapper.createArrayNode();
            ObjectNode content = mapper.createObjectNode();
            ArrayNode parts = mapper.createArrayNode();

            // Cate un "part" pentru fiecare fisier (base64), in ordine
            for (int i = 0; i < files.size(); i++) {
                Path f = files.get(i);
                byte[] bytes = Files.readAllBytes(f);
                String base64 = Base64.getEncoder().encodeToString(bytes);

                ObjectNode filePart = mapper.createObjectNode();
                ObjectNode inlineData = mapper.createObjectNode();
                inlineData.put("mime_type", guessMime(f.toString()));
                inlineData.put("data", base64);
                filePart.set("inline_data", inlineData);
                parts.add(filePart);

                log.info("Atasat la bundle: {} ({})", f.getFileName(), types.get(i));
            }

            // Ultimul "part": promptul text
            ObjectNode textPart = mapper.createObjectNode();
            textPart.put("text", buildBundlePrompt(types));
            parts.add(textPart);

            content.set("parts", parts);
            contents.add(content);
            root.set("contents", contents);
            root.set("generationConfig", buildGenerationConfig());

            String requestBody = mapper.writeValueAsString(root);
            return cleanJsonResponse(call(requestBody));

        } catch (Exception e) {
            log.error("Eroare Gemini (bundle): {}", e.getMessage());
            throw new RuntimeException("Eroare Gemini: " + e.getMessage(), e);
        }
    }

    /**
     * Promptul: descrie ce documente sunt si cere structura JSON dorita.
     */
    private String buildBundlePrompt(List<String> types) {
        return """
            Esti un expert in comert international si vama din Romania.
            Primesti %d documente din ACELASI dosar (tipuri: %s).
            Documentele pot fi in orice limba (romana, engleza, germana, franceza, italiana, turca).
            Analizeaza-le IMPREUNA si coreleaza informatiile intre ele.

            Returneaza UN SINGUR obiect JSON valid, cu EXACT aceste doua chei:
            {
              "extractedFields": { ... },
              "briefingText": "..."
            }

            Reguli pentru "extractedFields":
            - TOATE valorile sunt STRING-uri simple (nu obiecte, nu array-uri).
            - Chei separate cu prefix comun, in romana, cu underscore:
              expeditor_nume, expeditor_adresa, expeditor_cui, expeditor_tara,
              destinatar_nume, destinatar_adresa, destinatar_cui, destinatar_tara,
              greutate_bruta_kg, greutate_neta_kg, valoare_totala, moneda,
              nr_colete, tara_origine, tara_destinatie, incoterms, cod_taric,
              nr_cmr, vehicul, nr_document, data_document, marfa_descriere.
            - Daca sunt mai multe articole, combina descrierea intr-un singur string cu "; ".
            - NU include chei pentru care nu ai gasit date. NU inventa nimic.

            Reguli pentru "briefingText":
            - Text profesional in romana: cine trimite, ce marfa, de unde, catre cine;
              parti implicate (cu CUI/VAT daca exista); marfa, greutati, colete;
              valoare, moneda, incoterms; transport (mod, vehicul, CMR);
              ce informatii lipsesc sau trebuie verificate manual.
            - Text simplu, fara markdown (fara **, fara #).
            """.formatted(types.size(), String.join(", ", types));
    }

    /**
 * Q&A pe TEXT: primeste un prompt gata asamblat (context + intrebare)
 * si intoarce raspunsul lui Gemini ca text simplu (nu JSON).
 */
public String askText(String prompt) {
    try {
        ObjectNode root = mapper.createObjectNode();
        ArrayNode contents = mapper.createArrayNode();
        ObjectNode content = mapper.createObjectNode();
        ArrayNode parts = mapper.createArrayNode();

        ObjectNode textPart = mapper.createObjectNode();
        textPart.put("text", prompt);
        parts.add(textPart);

        content.set("parts", parts);
        contents.add(content);
        root.set("contents", contents);

        // Config pentru TEXT: temperatura mica, FARA responseMimeType=json
        ObjectNode config = mapper.createObjectNode();
        config.put("temperature", 0.2);
        config.put("maxOutputTokens", MAX_OUTPUT_TOKENS);
        root.set("generationConfig", config);

        return call(mapper.writeValueAsString(root));
    } catch (Exception e) {
        log.error("Eroare Gemini (ask): {}", e.getMessage());
        throw new RuntimeException("Eroare Gemini: " + e.getMessage(), e);
    }
}
    /**
     * Verifica daca API-ul e disponibil. Folosit de endpoint-ul /ai/status.
     */
    public boolean isAvailable() {
        try {
            String url = "https://generativelanguage.googleapis.com/v1beta/models/"
                    + model + "?key=" + apiKey;
            ResponseEntity<String> r = restTemplate.getForEntity(url, String.class);
            return r.getStatusCode() == HttpStatus.OK;
        } catch (Exception e) {
            return false;
        }
    }

    // ==================== APEL HTTP ====================

    /**
     * Trimite request-ul la Gemini si extrage textul din raspuns.
     */
    private String call(String requestBody) {
        String url = "https://generativelanguage.googleapis.com/v1beta/models/"
                + model + ":generateContent?key=" + apiKey;

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);

        ResponseEntity<String> response = restTemplate.postForEntity(
                url, new HttpEntity<>(requestBody, headers), String.class);

        try {
            // Structura raspunsului Gemini: candidates[0].content.parts[0].text
            JsonNode root = mapper.readTree(response.getBody());
            return root.get("candidates").get(0)
                    .get("content").get("parts").get(0)
                    .get("text").asText();
        } catch (Exception e) {
            throw new RuntimeException("Nu am putut parsa raspunsul Gemini: " + e.getMessage());
        }
    }

    /**
     * Plasa de siguranta: daca totusi vine cu ```json ... ```, il curatam.
     * Cu responseMimeType=application/json de obicei nu mai e nevoie.
     */
    private String cleanJsonResponse(String text) {
        return text
                .replaceAll("(?s)^```json\\s*", "")
                .replaceAll("(?s)^```\\s*", "")
                .replaceAll("(?s)\\s*```\\s*$", "")
                .trim();
    }

    // ==================== CONFIG GENERARE ====================

    /**
     * Setarile pentru generare:
     *   - temperature 0.1 = raspunsuri consistente
     *   - maxOutputTokens 16384 = suficient pentru extractedFields + briefing
     *   - responseMimeType application/json = FORTEAZA raspuns JSON valid
     *     (asa scapam de markdown si de parsari fragile)
     */
    private ObjectNode buildGenerationConfig() {
        ObjectNode config = mapper.createObjectNode();
        config.put("temperature", 0.1);
        config.put("maxOutputTokens", MAX_OUTPUT_TOKENS);
        config.put("responseMimeType", "application/json");
        return config;
    }

    // ==================== HELPERS ====================

    private String guessMime(String path) {
        String p = path.toLowerCase();
        if (p.endsWith(".pdf")) return "application/pdf";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        return "application/octet-stream";
    }
}
