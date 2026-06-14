package ro.customslink.notification_service.event;

import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;
import ro.customslink.notification_service.config.RabbitConfig;
import ro.customslink.notification_service.model.Notification;
import ro.customslink.notification_service.repository.NotificationRepository;
import ro.customslink.notification_service.service.ClientLookupService;
import ro.customslink.notification_service.service.SmsService;

@Component
@RequiredArgsConstructor
public class NotificationConsumer {

    private static final Logger log = LoggerFactory.getLogger(NotificationConsumer.class);

    private final ClientLookupService clientLookup;
    private final SmsService smsService;
    private final NotificationRepository notificationRepository;

    // CONSUMER 1 — SMS
    @RabbitListener(queues = RabbitConfig.SMS_QUEUE)
    public void onSms(DocumentFinalizedEvent ev) {
        log.info("[sms.queue] primit eveniment shipmentId={}", ev.getShipmentId());
        Long clientId = clientLookup.getClientId(ev.getShipmentId());
        if (clientId == null) { log.warn("Fara client pentru shipment {}", ev.getShipmentId()); return; }

        String phone = clientLookup.getPhone(clientId);
        if (phone == null || phone.isBlank()) { log.warn("Clientul {} nu are telefon", clientId); return; }

        String ref = clientLookup.getReferenceNumber(ev.getShipmentId());
        String dosar = (ref != null && !ref.isBlank()) ? ref : ("#" + ev.getShipmentId());

        smsService.sendSms(phone,
                "CustomsLink: declaratia vamala (" + ev.getDocumentType() +
                ") pentru dosarul " + dosar + " este gata.");
    }

    // CONSUMER 2 — notificare in-app (salveaza rand in DB)
    @RabbitListener(queues = RabbitConfig.INAPP_QUEUE)
    public void onInApp(DocumentFinalizedEvent ev) {
        log.info("[inapp.queue] primit eveniment shipmentId={}", ev.getShipmentId());
        Long clientId = clientLookup.getClientId(ev.getShipmentId());
        if (clientId == null) return;

        String ref = clientLookup.getReferenceNumber(ev.getShipmentId());
        String dosar = (ref != null && !ref.isBlank()) ? ref : ("#" + ev.getShipmentId());

        notificationRepository.save(Notification.builder()
                .userId(clientId)
                .shipmentId(ev.getShipmentId())
                .message("Declaratia vamala pentru dosarul " + dosar + " este disponibila.")
                .build());
    }
}
