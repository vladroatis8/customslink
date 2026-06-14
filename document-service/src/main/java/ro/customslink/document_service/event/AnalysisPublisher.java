package ro.customslink.document_service.event;

import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Component;
import ro.customslink.document_service.config.RabbitConfig;

@Component
@RequiredArgsConstructor
public class AnalysisPublisher {

    private static final Logger log = LoggerFactory.getLogger(AnalysisPublisher.class);
    private final RabbitTemplate rabbitTemplate;

    public void publish(Long shipmentId) {
        rabbitTemplate.convertAndSend("", RabbitConfig.ANALYSIS_QUEUE, new AnalysisJob(shipmentId));
        log.info("Job de analiza pus pe coada pentru dosarul {}", shipmentId);
    }
}