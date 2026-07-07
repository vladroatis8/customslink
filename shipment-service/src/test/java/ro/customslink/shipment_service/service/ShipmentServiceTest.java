package ro.customslink.shipment_service.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import ro.customslink.shipment_service.entity.ShipmentEntity;
import ro.customslink.shipment_service.repository.ShipmentRepository;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;


 //Teste unitare pentru automatul de stari al dosarului: {@link ShipmentService#updateStatus}.
 // Inlocuim repository-ul cu un "mock" ,
 // ca sa testam logica de tranzitie prin LRN/MRN.
 
class ShipmentServiceTest {

    private ShipmentRepository repository;
    private ShipmentService service;

    @BeforeEach
    void setUp() {
        repository = mock(ShipmentRepository.class);
        service = new ShipmentService(repository);

        when(repository.save(any(ShipmentEntity.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
    }

    //creem un dosar intr-o stare data si ii spune mock-ului sa-l returnezela findById(1).
    private ShipmentEntity dosarInStarea(String status) {
        ShipmentEntity s = ShipmentEntity.builder()
                .id(1L)
                .referenceNumber("IMP-2026-00001")
                .type("IMPORT")
                .status(status)
                .clientId(7L)
                .build();
        when(repository.findById(1L)).thenReturn(Optional.of(s));
        return s;
    }

    //da
    @Test
    @DisplayName("NOU -> IN_LUCRU este permis")
    void nouLucruDa() {
        dosarInStarea("NOU");
        ShipmentEntity rezultat = service.updateStatus(1L, "IN_LUCRU");
        assertEquals("IN_LUCRU", rezultat.getStatus());
    }

    @Test
    @DisplayName("IN_LUCRU -> ANULAT este permis")
    void inLucruAnulatDa() {
        dosarInStarea("IN_LUCRU");
        ShipmentEntity rezultat = service.updateStatus(1L, "ANULAT");
        assertEquals("ANULAT", rezultat.getStatus());
    }

    @Test
    @DisplayName("IN_LUCRU -> DEPUS cu LRN este permis")
    void inLucruDepusDa() {
        ShipmentEntity dosar = dosarInStarea("IN_LUCRU");
        dosar.setTransportDocumentRef("LRN123");
        ShipmentEntity rezultat = service.updateStatus(1L, "DEPUS");
        assertEquals("DEPUS", rezultat.getStatus());
    }

    @Test
    @DisplayName("DEPUS -> LIBER_DE_VAMA cu MRN este permis")
    void depusLiberDa() {
        ShipmentEntity dosar = dosarInStarea("DEPUS");
        dosar.setMrnNumber("MRN456");
        ShipmentEntity rezultat = service.updateStatus(1L, "LIBER_DE_VAMA");
        assertEquals("LIBER_DE_VAMA", rezultat.getStatus());
    }

    //nu
    @Test
    @DisplayName("NOU -> FINALIZAT respins")
    void nouFinalizatNu() {
        dosarInStarea("NOU");
        assertThrows(IllegalArgumentException.class,() -> service.updateStatus(1L, "FINALIZAT"));
    }

    @Test
    @DisplayName("IN_LUCRU -> DEPUS fara LRN respins")
    void inLucruDepusFaraLrnNU() {
        dosarInStarea("IN_LUCRU"); 
        assertThrows(IllegalArgumentException.class, () -> service.updateStatus(1L, "DEPUS"));
        verify(repository, never()).save(any());
    }

    @Test
    @DisplayName("DEPUS -> LIBER_DE_VAMA fara MRN respins")
    void depusLiberFaraMrnNU() {
        dosarInStarea("DEPUS");
        assertThrows(IllegalArgumentException.class,() -> service.updateStatus(1L, "LIBER_DE_VAMA"));
        verify(repository, never()).save(any());
    }

    @Test
    @DisplayName("FINALIZAT -> orice,respins")
    void finalizatEsteStareDeAbsorbtie() {
        dosarInStarea("FINALIZAT");
        assertThrows(IllegalArgumentException.class,() -> service.updateStatus(1L, "IN_LUCRU"));
    }
}
