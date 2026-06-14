package ro.customslink.shipment_service.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import ro.customslink.shipment_service.entity.ShipmentEntity;
import ro.customslink.shipment_service.service.ShipmentService;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/shipments")
@CrossOrigin(origins = "*")
@RequiredArgsConstructor
public class ShipmentController {

    private final ShipmentService shipmentService;

    // Toate dosarele (pt admin)
    @GetMapping
    public List<ShipmentEntity> getAllShipments() {
        return shipmentService.getAllShipments();
    }

    // Dosarele unui client specific
    @GetMapping("/client/{clientId}")
    public List<ShipmentEntity> getShipmentsByClient(@PathVariable Long clientId) {
        return shipmentService.getShipmentsByClientId(clientId);
    }

    // Dosare filtrate dupa status
    @GetMapping("/status/{status}")
    public List<ShipmentEntity> getShipmentsByStatus(@PathVariable String status) {
        return shipmentService.getShipmentsByStatus(status.toUpperCase());
    }

    // Un dosar specific
    @GetMapping("/{id}")
    public ResponseEntity<?> getShipmentById(@PathVariable Long id) {
        return shipmentService.getShipmentById(id)
                .map(s -> ResponseEntity.ok((Object) s))
                .orElse(ResponseEntity.status(HttpStatus.NOT_FOUND)
                        .body(Map.of("error", "Dosar negasit cu ID: " + id)));
    }

    // Apel INTERN (notification-service): citeste dosarul pentru SMS/notificari.
    // Permis fara token in SecurityConfig; blocat extern in nginx.
    @GetMapping("/internal/{id}")
    public ResponseEntity<?> getShipmentInternal(@PathVariable Long id) {
        return shipmentService.getShipmentById(id)
                .map(s -> ResponseEntity.ok((Object) s))
                .orElse(ResponseEntity.status(HttpStatus.NOT_FOUND)
                        .body(Map.of("error", "Dosar negasit cu ID: " + id)));
    }

    // Creare dosar nou
    @PostMapping
    public ResponseEntity<?> createShipment(@RequestBody ShipmentEntity shipment) {
        try {
            ShipmentEntity saved = shipmentService.createShipment(shipment);
            return ResponseEntity.status(HttpStatus.CREATED).body(saved);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("error", e.getMessage()));
        }
    }

    // Actualizare dosar
    @PutMapping("/{id}")
    public ResponseEntity<?> updateShipment(@PathVariable Long id, @RequestBody ShipmentEntity newDetails) {
        try {
            ShipmentEntity updated = shipmentService.updateShipment(id, newDetails);
            return ResponseEntity.ok(updated);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", e.getMessage()));
        }
    }

    // Schimbare status (endpoint dedicat - mai curat decat PUT cu tot obiectul)
    @PatchMapping("/{id}/status")
    public ResponseEntity<?> updateStatus(@PathVariable Long id, @RequestBody Map<String, String> body) {
        String newStatus = body.get("status");
        if (newStatus == null || newStatus.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Statusul este obligatoriu"));
        }
        try {
            ShipmentEntity updated = shipmentService.updateStatus(id, newStatus.toUpperCase());
            return ResponseEntity.ok(updated);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", e.getMessage()));
        }
    }

    // Stergere dosar
    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteShipment(@PathVariable Long id) {
        if (shipmentService.deleteShipment(id)) {
            return ResponseEntity.noContent().build();
        }
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("error", "Dosar negasit cu ID: " + id));
    }
}
