package ro.customslink.document_service.event;

import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Component;
import ro.customslink.document_service.config.RabbitConfig;

@Component
@RequiredArgsConstructor
public class NotificationPublisher {

    private static final Logger log = LoggerFactory.getLogger(NotificationPublisher.class);
    private final RabbitTemplate rabbitTemplate;

    public void publishFinalized(DocumentFinalizedEvent event) {
        
        rabbitTemplate.convertAndSend(RabbitConfig.EXCHANGE, "", event);
        log.info("Eveniment publicat in RabbitMQ pentru shipmentId={}", event.getShipmentId());
    }
}