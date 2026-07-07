package ro.customslink.notification_service.event;

import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;
import ro.customslink.notification_service.config.RabbitConfig;
import ro.customslink.notification_service.model.Notification;
import ro.customslink.notification_service.model.ProcessedEvent;
import ro.customslink.notification_service.repository.NotificationRepository;
import ro.customslink.notification_service.repository.ProcessedEventRepository;
import ro.customslink.notification_service.service.ClientLookupService;
import ro.customslink.notification_service.service.SmsService;

@Component
@RequiredArgsConstructor
public class NotificationConsumer {

    private static final Logger log = LoggerFactory.getLogger(NotificationConsumer.class);

    private final ClientLookupService clientLookup;
    private final SmsService smsService;
    private final NotificationRepository notificationRepository;
    private final ProcessedEventRepository processedRepository;

    // CONSUMER 1 — SMS
    @RabbitListener(queues = RabbitConfig.SMS_QUEUE)
    public void onSms(DocumentFinalizedEvent ev) {
        log.info("[sms.queue] primit eveniment shipmentId={}", ev.getShipmentId());

        // IDEMPOTENTA: daca evenimentul a fost deja tratat pe canalul SMS, iesim.
        if (alreadyHandled(ev.getShipmentId(), ev.getDocumentType(), "SMS")) {
            log.info("[sms.queue] DUPLICAT ignorat shipmentId={}", ev.getShipmentId());
            return;
        }

        ClientLookupService.ShipmentInfo info = clientLookup.getShipmentInfo(ev.getShipmentId());
        if (info.clientId() == null) { log.warn("Fara client pentru shipment {}", ev.getShipmentId()); return; }

        String phone = clientLookup.getPhone(info.clientId());
        if (phone == null || phone.isBlank()) { log.warn("Clientul {} nu are telefon", info.clientId()); return; }

        String ref = info.referenceNumber();
        String dosar = (ref != null && !ref.isBlank()) ? ref : ("#" + ev.getShipmentId());

        smsService.sendSms(phone,
                "CustomsLink: declaratia vamala (" + ev.getDocumentType() +
                ") pentru dosarul " + dosar + " este gata.");

        markHandled(ev.getShipmentId(), ev.getDocumentType(), "SMS");
    }

    // CONSUMER 2 — notificare in-app (salveaza rand in DB)
    @RabbitListener(queues = RabbitConfig.INAPP_QUEUE)
    public void onInApp(DocumentFinalizedEvent ev) {
        log.info("[inapp.queue] primit eveniment shipmentId={}", ev.getShipmentId());

        // IDEMPOTENTA: o singura notificare in-app per (dosar, tip document).
        if (alreadyHandled(ev.getShipmentId(), ev.getDocumentType(), "INAPP")) {
            log.info("[inapp.queue] DUPLICAT ignorat shipmentId={}", ev.getShipmentId());
            return;
        }

        ClientLookupService.ShipmentInfo info = clientLookup.getShipmentInfo(ev.getShipmentId());
        if (info.clientId() == null) return;

        String ref = info.referenceNumber();
        String dosar = (ref != null && !ref.isBlank()) ? ref : ("#" + ev.getShipmentId());

        notificationRepository.save(Notification.builder()
                .userId(info.clientId())
                .shipmentId(ev.getShipmentId())
                .message("Declaratia vamala pentru dosarul " + dosar + " este disponibila.")
                .build());

        markHandled(ev.getShipmentId(), ev.getDocumentType(), "INAPP");
    }

    // "Am mai tratat evenimentul asta pe canalul asta?" — simplu: caut in DB.
    private boolean alreadyHandled(Long shipmentId, String documentType, String channel) {
        return processedRepository.existsByShipmentIdAndDocumentTypeAndChannel(
                shipmentId, documentType, channel);
    }

    // Notez in DB ca am tratat evenimentul, ca data viitoare sa-l ignor.
    private void markHandled(Long shipmentId, String documentType, String channel) {
        processedRepository.save(ProcessedEvent.builder()
                .shipmentId(shipmentId)
                .documentType(documentType)
                .channel(channel)
                .build());
    }
}
