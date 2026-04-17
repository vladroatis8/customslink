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
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.RestTemplate;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Base64;

/**
 * Comunicare cu Google Gemini API.
 *
 * Include:
 * - Retry cu exponential backoff pentru erori 503/429 (rate limiting / overload)
 * - maxOutputTokens mărit la 16384 pentru documente complexe
 * - Curățare robustă JSON (markdown fences + JSON trunchiat)
 * - Prompt care cere chei plate (string-uri simple, nu obiecte imbricate)
 */
@Service
public class GeminiService {

    private static final Logger log = LoggerFactory.getLogger(GeminiService.class);

    private static final int MAX_RETRIES = 3;
    private static final long INITIAL_BACKOFF_MS = 2000;
    private static final int MAX_OUTPUT_TOKENS = 16384;

    private final RestTemplate restTemplate = new RestTemplate();
    private final ObjectMapper mapper = new ObjectMapper();

    @Value("${gemini.api-key}")
    private String apiKey;

    @Value("${gemini.model:gemini-2.5-flash}")
    private String model;

    public String analyzeFile(Path filePath, String documentType) {
        try {
            byte[] bytes = Files.readAllBytes(filePath);
            String base64 = Base64.getEncoder().encodeToString(bytes);
            String mime = guessMime(filePath.toString());

            log.info("Trimit la Gemini: {} ({}, {} KB, model: {})",
                    filePath.getFileName(), documentType, bytes.length / 1024, model);

            String body = buildRequest(base64, mime, buildPrompt(documentType));
            long start = System.currentTimeMillis();
            String result = callWithRetry(body);
            log.info("Răspuns Gemini în {} ms", System.currentTimeMillis() - start);

            return result;
        } catch (Exception e) {
            log.error("Eroare Gemini pentru {}: {}", filePath.getFileName(), e.getMessage());
            throw new RuntimeException("Eroare Gemini: " + e.getMessage());
        }
    }

    public String analyzeText(String text, String documentType) {
        try {
            String prompt = buildPrompt(documentType) + "\n\nTextul documentului:\n" + text;
            String body = buildTextRequest(prompt);
            return callWithRetry(body);
        } catch (Exception e) {
            log.error("Eroare Gemini text: {}", e.getMessage());
            throw new RuntimeException("Eroare Gemini: " + e.getMessage());
        }
    }

    /**
     * Generează briefing final. Returnează null dacă eșuează după retry —
     * DocumentService va face fallback programatic în acest caz.
     */
    public String generateBriefing(String allExtractedData, int docCount) {
        String prompt = """
            Ești un asistent expert pentru comisionari vamali din România.
            
            Am analizat %d documente dintr-un dosar de import/export.
            Mai jos sunt datele extrase (JSON).
            
            Generează un BRIEFING PROFESIONAL în limba română, structurat clar:
            - Cine trimite, ce marfă, de unde, către cine
            - Părți implicate (expeditor, destinatar, cu CUI/VAT dacă există)
            - Descrierea mărfii, greutăți, număr colete
            - Valoare, monedă, condiții de livrare (incoterms)
            - Transport (mod, vehicul, CMR)
            - Ce informații lipsesc sau trebuie verificate manual
            
            Fii concis și profesional. Returnează DOAR textul briefing-ului — fără JSON, fără markdown.
            
            Date extrase:
            %s
            """.formatted(docCount, allExtractedData);

        try {
            String body = buildTextRequest(prompt);
            return callWithRetry(body);
        } catch (Exception e) {
            log.error("Eroare briefing chiar și după retry: {}", e.getMessage());
            return null;
        }
    }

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

    // ==================== PRIVATE ====================

    /**
     * Retry cu exponential backoff pentru 503 și 429.
     * - 503 (ServerError): retry, temporar
     * - 429 (ClientError, rate limit): retry, temporar
     * - 4xx (400, 401, 403, 404): NU retry, eroare permanentă
     */
    private String callWithRetry(String requestBody) {
        long backoff = INITIAL_BACKOFF_MS;
        Exception lastException = null;

        for (int attempt = 1; attempt <= MAX_RETRIES + 1; attempt++) {
            try {
                return call(requestBody);
            } catch (HttpServerErrorException e) {
                lastException = e;
                if (attempt > MAX_RETRIES) {
                    log.error("Gemini a eșuat după {} încercări cu {}: {}",
                            MAX_RETRIES + 1, e.getStatusCode(), e.getMessage());
                    throw new RuntimeException("Gemini indisponibil: " + e.getStatusCode(), e);
                }
                log.warn("Gemini a răspuns {} — încerc din nou peste {} ms (încercarea {}/{})",
                        e.getStatusCode(), backoff, attempt + 1, MAX_RETRIES + 1);
                sleep(backoff);
                backoff *= 2;
            } catch (HttpClientErrorException e) {
                if (e.getStatusCode() == HttpStatus.TOO_MANY_REQUESTS) {
                    lastException = e;
                    if (attempt > MAX_RETRIES) {
                        throw new RuntimeException("Rate limit depășit: " + e.getMessage(), e);
                    }
                    log.warn("Rate limit (429) — aștept {} ms (încercarea {}/{})",
                            backoff, attempt + 1, MAX_RETRIES + 1);
                    sleep(backoff);
                    backoff *= 2;
                } else {
                    log.error("Gemini a returnat eroare permanentă {}: {}",
                            e.getStatusCode(), e.getMessage());
                    throw new RuntimeException("Gemini eroare: " + e.getStatusCode(), e);
                }
            } catch (Exception e) {
                lastException = e;
                if (attempt > MAX_RETRIES) {
                    throw new RuntimeException("Eroare Gemini: " + e.getMessage(), e);
                }
                log.warn("Eroare neașteptată la încercarea {}: {}", attempt, e.getMessage());
                sleep(backoff);
                backoff *= 2;
            }
        }

        throw new RuntimeException("Gemini a eșuat după toate retry-urile", lastException);
    }

    private String call(String requestBody) {
        String url = "https://generativelanguage.googleapis.com/v1beta/models/"
                + model + ":generateContent?key=" + apiKey;

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);

        ResponseEntity<String> response = restTemplate.postForEntity(
                url, new HttpEntity<>(requestBody, headers), String.class);

        try {
            JsonNode root = mapper.readTree(response.getBody());
            String text = root.get("candidates").get(0)
                    .get("content").get("parts").get(0)
                    .get("text").asText();

            return cleanJsonResponse(text);
        } catch (Exception e) {
            throw new RuntimeException("Nu am putut parsa răspunsul Gemini: " + e.getMessage());
        }
    }

    /**
     * Curăță răspunsul:
     * 1. Scoate markdown fences
     * 2. Dacă JSON-ul pare trunchiat, încearcă să-l repare
     */
    private String cleanJsonResponse(String text) {
        String cleaned = text
                .replaceAll("(?s)^```json\\s*", "")
                .replaceAll("(?s)^```\\s*", "")
                .replaceAll("(?s)\\s*```\\s*$", "")
                .trim();

        if (cleaned.startsWith("{")) {
            try {
                mapper.readTree(cleaned);
                return cleaned;
            } catch (Exception e) {
                log.warn("JSON invalid de la Gemini — încerc reparare. Eroare: {}", e.getMessage());
                return tryRepairTruncatedJson(cleaned);
            }
        }

        return cleaned;
    }

    /**
     * Repară JSON trunchiat: tăiem la ultima poziție sigură, numărăm { vs } și [ vs ],
     * adăugăm ce lipsește la final.
     */
    private String tryRepairTruncatedJson(String broken) {
        int lastSafe = Math.max(broken.lastIndexOf("\","), broken.lastIndexOf("},"));
        if (lastSafe < 0) lastSafe = broken.lastIndexOf("\"");
        if (lastSafe < 0) return "{}";

        String trimmed = broken.substring(0, lastSafe + 1);
        if (trimmed.endsWith(",")) trimmed = trimmed.substring(0, trimmed.length() - 1);

        int openBraces = 0, closeBraces = 0, openBrackets = 0, closeBrackets = 0;
        boolean inString = false;
        boolean escape = false;
        for (char c : trimmed.toCharArray()) {
            if (escape) { escape = false; continue; }
            if (c == '\\') { escape = true; continue; }
            if (c == '"') inString = !inString;
            if (inString) continue;
            if (c == '{') openBraces++;
            else if (c == '}') closeBraces++;
            else if (c == '[') openBrackets++;
            else if (c == ']') closeBrackets++;
        }

        StringBuilder fixed = new StringBuilder(trimmed);
        for (int i = 0; i < openBrackets - closeBrackets; i++) fixed.append(']');
        for (int i = 0; i < openBraces - closeBraces; i++) fixed.append('}');

        String result = fixed.toString();
        try {
            mapper.readTree(result);
            log.info("Reparare JSON reușită — am recuperat {} caractere din {}",
                    result.length(), broken.length());
            return result;
        } catch (Exception e) {
            log.warn("Reparare JSON eșuată. Returnăm {{}}");
            return "{}";
        }
    }

    private void sleep(long ms) {
        try { Thread.sleep(ms); }
        catch (InterruptedException e) { Thread.currentThread().interrupt(); }
    }

    /**
     * Prompt care cere chei SIMPLE, string-uri, cu prefix pentru conceptele complexe.
     * Asta previne [object Object] în UI.
     */
    private String buildPrompt(String documentType) {
        return """
            Ești un expert în comerț internațional și vamă.
            Analizează acest document de tip %s.
            Documentul poate fi în orice limbă (română, engleză, germană, franceză, italiană, turcă).
            
            Extrage TOATE informațiile relevante pe care le găsești.
            
            REGULI STRICTE pentru JSON-ul returnat:
            1. TOATE valorile trebuie să fie STRING-uri simple (nu obiecte, nu array-uri).
            2. Dacă un concept are mai multe părți (ex. expeditorul are nume + adresă + CUI),
               folosește chei SEPARATE cu prefix comun:
               - expeditor_nume, expeditor_adresa, expeditor_cui, expeditor_tara
               - destinatar_nume, destinatar_adresa, destinatar_cui, destinatar_tara
            3. Folosește nume de chei CONSISTENTE, cu underscore, în română:
               - greutate_bruta_kg (NU "greutate totala bruta" sau alte variante)
               - greutate_neta_kg
               - valoare_totala (moneda merge în câmp separat, NU "valoare_totala_euro")
               - moneda (ex: "EUR", "USD", "RON")
               - nr_colete, tara_origine, tara_destinatie, incoterms
               - cod_taric, nr_cmr, vehicul, nr_document, data_document
               - marfa_descriere (descriere text simplu)
            4. Dacă sunt mai multe articole de marfă, combină descrierea într-un singur
               string separat cu "; " (ex: "Profile aluminiu 100kg; Piese metalice 50kg").
            5. NU include câmpuri pentru care nu ai găsit date.
            6. NU inventa nimic — doar ce vezi clar în document.
            7. Valorile numerice ca string (ex: "660" nu 660).
            
            Returnează DOAR un JSON valid. Fără markdown, fără text în jur.
            """.formatted(documentType);
    }

    private String buildRequest(String base64, String mime, String prompt) {
        try {
            ObjectNode root = mapper.createObjectNode();
            ArrayNode contents = mapper.createArrayNode();
            ObjectNode content = mapper.createObjectNode();
            ArrayNode parts = mapper.createArrayNode();

            ObjectNode filePart = mapper.createObjectNode();
            ObjectNode inlineData = mapper.createObjectNode();
            inlineData.put("mime_type", mime);
            inlineData.put("data", base64);
            filePart.set("inline_data", inlineData);
            parts.add(filePart);

            ObjectNode textPart = mapper.createObjectNode();
            textPart.put("text", prompt);
            parts.add(textPart);

            content.set("parts", parts);
            contents.add(content);
            root.set("contents", contents);

            ObjectNode config = mapper.createObjectNode();
            config.put("temperature", 0.1);
            config.put("maxOutputTokens", MAX_OUTPUT_TOKENS);
            root.set("generationConfig", config);

            return mapper.writeValueAsString(root);
        } catch (Exception e) {
            throw new RuntimeException("Eroare construire request: " + e.getMessage());
        }
    }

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

            ObjectNode config = mapper.createObjectNode();
            config.put("temperature", 0.1);
            config.put("maxOutputTokens", MAX_OUTPUT_TOKENS);
            root.set("generationConfig", config);

            return mapper.writeValueAsString(root);
        } catch (Exception e) {
            throw new RuntimeException("Eroare construire request: " + e.getMessage());
        }
    }

    private String guessMime(String path) {
        String p = path.toLowerCase();
        if (p.endsWith(".pdf")) return "application/pdf";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".tiff") || p.endsWith(".tif")) return "image/tiff";
        if (p.endsWith(".webp")) return "image/webp";
        if (p.endsWith(".bmp")) return "image/bmp";
        return "application/octet-stream";
    }
}