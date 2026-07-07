package ro.customslink.notification_service.event;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import ro.customslink.notification_service.model.Notification;
import ro.customslink.notification_service.repository.NotificationRepository;
import ro.customslink.notification_service.repository.ProcessedEventRepository;
import ro.customslink.notification_service.service.ClientLookupService;
import ro.customslink.notification_service.service.SmsService;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

//Test de integrare pentru notification-service,cand vine semnalul de "document finalizat",
 //clientul primeste notificarea corecta. @DataJpaTest porneste o baza de date reala mica H2 in memorie si ne darepository-urile .

@DataJpaTest
class NotificationConsumerIntegrationTest {

    @Autowired private NotificationRepository notificationRepository;
    @Autowired private ProcessedEventRepository processedRepository;

    private ClientLookupService clientLookup;
    private SmsService smsService;
    private NotificationConsumer consumer;

    @BeforeEach
    void setUp() {
        clientLookup = mock(ClientLookupService.class);
        smsService = mock(SmsService.class);

        consumer = new NotificationConsumer(
                clientLookup, smsService, notificationRepository, processedRepository);

        when(clientLookup.getShipmentInfo(1L))
                .thenReturn(new ClientLookupService.ShipmentInfo(7L, "IMP-2026-00001"));
        when(clientLookup.getPhone(7L)).thenReturn("0721234567");
    }

    // semnalul 
    private DocumentFinalizedEvent eveniment() {
        return DocumentFinalizedEvent.builder()
                .shipmentId(1L)
                .shipmentType("IMPORT")
                .documentType("DVI")
                .originalFilename("factura.pdf")
                .build();
    }

    @Test
    @DisplayName("Doc fin -> notificare in-app in bd")
    void notificareInAppSalvata() {
        consumer.onInApp(eveniment());

        List<Notification> aleClientului7 =
                notificationRepository.findByUserIdOrderByCreatedAtDesc(7L);

        assertEquals(1, aleClientului7.size());
        Notification n = aleClientului7.get(0);
        assertEquals(1L, n.getShipmentId());
        assertTrue(n.getMessage().contains("IMP-2026-00001"));
    }

    @Test
    @DisplayName("Doc fin -> SMS cu telefonul si textul")
    void smsTrimis() {
        consumer.onSms(eveniment());
        verify(smsService).sendSms(eq("0721234567"), contains("IMP-2026-00001"));
    }

    @Test
    @DisplayName("Dosar fara client -> nu se salveaza nicio notificare")
    void faraClientNuSalveaza() {
        when(clientLookup.getShipmentInfo(1L))
                .thenReturn(new ClientLookupService.ShipmentInfo(null, null));

        consumer.onInApp(eveniment());
        assertTrue(notificationRepository.findByUserIdOrderByCreatedAtDesc(7L).isEmpty());
    }
}
