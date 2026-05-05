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

/**
 * Comunicare cu Google Gemini API.
 *
 * Doua operatii:
 *   - analyzeFile(path, type)        -> trimite un PDF/imagine, primeste JSON cu date
 *   - generateBriefing(json, count)  -> primeste JSON-ul combinat, returneaza text-rezumat
 *
 * Daca Gemini esueaza din orice motiv (rate limit, timeout, JSON invalid),
 * metoda arunca RuntimeException — utilizatorul va vedea eroare si va reincerca.
 */
@Service
public class GeminiService {

    private static final Logger log = LoggerFactory.getLogger(GeminiService.class);

    // Limita de tokens pentru raspuns. Daca o ridici, eviti truncherea pe documente complexe.
    private static final int MAX_OUTPUT_TOKENS = 16384;

    private final RestTemplate restTemplate = new RestTemplate();
    private final ObjectMapper mapper = new ObjectMapper();

    @Value("${gemini.api-key}")
    private String apiKey;

    @Value("${gemini.model:gemini-2.5-flash}")
    private String model;

    /**
     * Trimite un fisier (PDF/imagine) la Gemini si cere extragerea datelor in JSON.
     */
    public String analyzeFile(Path filePath, String documentType) {
        try {
            byte[] bytes = Files.readAllBytes(filePath);
            String base64 = Base64.getEncoder().encodeToString(bytes);
            String mime = guessMime(filePath.toString());

            log.info("Trimit la Gemini: {} ({}, {} KB)",
                    filePath.getFileName(), documentType, bytes.length / 1024);

            String requestBody = buildFileRequest(base64, mime, buildExtractionPrompt(documentType));
            String rawResponse = call(requestBody);
            return cleanJsonResponse(rawResponse);

        } catch (Exception e) {
            log.error("Eroare Gemini pentru {}: {}", filePath.getFileName(), e.getMessage());
            throw new RuntimeException("Eroare Gemini: " + e.getMessage(), e);
        }
    }

    /**
     * Cere lui Gemini sa genereze un text-rezumat profesional din datele extrase.
     */
    public String generateBriefing(String allExtractedData, int docCount) {
        String prompt = """
            Esti un asistent expert pentru comisionari vamali din Romania.

            Am analizat %d documente dintr-un dosar de import/export.
            Mai jos sunt datele extrase (JSON).

            Genereaza un BRIEFING PROFESIONAL in limba romana, structurat clar:
            - Cine trimite, ce marfa, de unde, catre cine
            - Parti implicate (expeditor, destinatar, cu CUI/VAT daca exista)
            - Descrierea marfii, greutati, numar colete
            - Valoare, moneda, conditii de livrare (incoterms)
            - Transport (mod, vehicul, CMR)
            - Ce informatii lipsesc sau trebuie verificate manual

            Fii concis si profesional. Returneaza DOAR textul briefing-ului,
            fara JSON, fara markdown (NU folosi ** sau * sau # — text simplu).

            Date extrase:
            %s
            """.formatted(docCount, allExtractedData);

        try {
            String requestBody = buildTextRequest(prompt);
            return call(requestBody);
        } catch (Exception e) {
            log.error("Eroare la generarea briefing-ului: {}", e.getMessage());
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
     * Curata raspunsul JSON: scoate ```json ... ``` daca Gemini il returneaza in markdown.
     */
    private String cleanJsonResponse(String text) {
        return text
                .replaceAll("(?s)^```json\\s*", "")
                .replaceAll("(?s)^```\\s*", "")
                .replaceAll("(?s)\\s*```\\s*$", "")
                .trim();
    }

    // ==================== PROMPT-URI ====================

    /**
     * Prompt pentru extragerea datelor dintr-un document.
     * Cere chei SIMPLE (string-uri, nu obiecte) ca sa evitam [object Object] in UI.
     */
    private String buildExtractionPrompt(String documentType) {
        return """
            Esti un expert in comert international si vama.
            Analizeaza acest document de tip %s.
            Documentul poate fi in orice limba (romana, engleza, germana, franceza, italiana, turca).

            Extrage TOATE informatiile relevante pe care le gasesti.

            REGULI STRICTE pentru JSON-ul returnat:
            1. TOATE valorile trebuie sa fie STRING-uri simple (nu obiecte, nu array-uri).
            2. Daca un concept are mai multe parti (ex. expeditorul are nume + adresa + CUI),
               foloseste chei SEPARATE cu prefix comun:
               - expeditor_nume, expeditor_adresa, expeditor_cui, expeditor_tara
               - destinatar_nume, destinatar_adresa, destinatar_cui, destinatar_tara
            3. Foloseste nume de chei CONSISTENTE, cu underscore, in romana:
               - greutate_bruta_kg, greutate_neta_kg
               - valoare_totala (moneda merge in camp separat)
               - moneda (ex: "EUR", "USD", "RON")
               - nr_colete, tara_origine, tara_destinatie, incoterms
               - cod_taric, nr_cmr, vehicul, nr_document, data_document
               - marfa_descriere (descriere text simplu)
            4. Daca sunt mai multe articole, combina descrierea intr-un singur string
               separat cu "; " (ex: "Profile aluminiu 100kg; Piese metalice 50kg").
            5. NU include campuri pentru care nu ai gasit date.
            6. NU inventa nimic — doar ce vezi clar in document.
            7. Valorile numerice ca string (ex: "660" nu 660).

            Returneaza DOAR un JSON valid. Fara markdown, fara text in jur.
            """.formatted(documentType);
    }

    // ==================== CONSTRUIRE REQUEST ====================

    /**
     * Request pentru fisier (PDF/imagine) + prompt text.
     */
    private String buildFileRequest(String base64, String mime, String prompt) {
        try {
            ObjectNode root = mapper.createObjectNode();
            ArrayNode contents = mapper.createArrayNode();
            ObjectNode content = mapper.createObjectNode();
            ArrayNode parts = mapper.createArrayNode();

            // Partea 1: fisierul codificat base64
            ObjectNode filePart = mapper.createObjectNode();
            ObjectNode inlineData = mapper.createObjectNode();
            inlineData.put("mime_type", mime);
            inlineData.put("data", base64);
            filePart.set("inline_data", inlineData);
            parts.add(filePart);

            // Partea 2: prompt-ul text
            ObjectNode textPart = mapper.createObjectNode();
            textPart.put("text", prompt);
            parts.add(textPart);

            content.set("parts", parts);
            contents.add(content);
            root.set("contents", contents);
            root.set("generationConfig", buildGenerationConfig());

            return mapper.writeValueAsString(root);
        } catch (Exception e) {
            throw new RuntimeException("Eroare construire request: " + e.getMessage());
        }
    }

    /**
     * Request doar cu text (folosit pentru briefing).
     */
    private String buildTextRequest(String prompt) {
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
            root.set("generationConfig", buildGenerationConfig());

            return mapper.writeValueAsString(root);
        } catch (Exception e) {
            throw new RuntimeException("Eroare construire request: " + e.getMessage());
        }
    }

    /**
     * Setarile pentru generare:
     *   - temperature 0.1 = raspunsuri consistente, putin "creative"
     *   - maxOutputTokens 16384 = suficient pentru documente complexe
     */
    private ObjectNode buildGenerationConfig() {
        ObjectNode config = mapper.createObjectNode();
        config.put("temperature", 0.1);
        config.put("maxOutputTokens", MAX_OUTPUT_TOKENS);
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