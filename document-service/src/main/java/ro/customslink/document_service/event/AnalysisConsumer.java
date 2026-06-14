package ro.customslink.document_service.event;

import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;
import ro.customslink.document_service.config.RabbitConfig;
import ro.customslink.document_service.service.DocumentService;

@Component
@RequiredArgsConstructor
public class AnalysisConsumer {

    private static final Logger log = LoggerFactory.getLogger(AnalysisConsumer.class);
    private final DocumentService documentService;

    @RabbitListener(queues = RabbitConfig.ANALYSIS_QUEUE)
    public void onAnalysisJob(AnalysisJob job) {
        log.info("[analysis.queue] START dosar {}", job.getShipmentId());
        documentService.analyzeShipment(job.getShipmentId());   // apelul Gemini, ca pana acum
        log.info("[analysis.queue] GATA dosar {}", job.getShipmentId());
    }
}