package ro.customslink.shipment_service.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import ro.customslink.shipment_service.entity.ShipmentEntity;
import ro.customslink.shipment_service.security.UserLookup;
import ro.customslink.shipment_service.service.ShipmentService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/shipments")
@CrossOrigin(origins = "*")
@RequiredArgsConstructor
public class ShipmentController {

    private final ShipmentService shipmentService;
    private final UserLookup userLookup;
    // Toate dosarele (pt admin)
    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping
    public List<ShipmentEntity> getAllShipments() {
        return shipmentService.getAllShipments();
    }

    // Dosarele unui client specific —  clientul vede DOAR dosarele lui, adminul pe oricare.
    @GetMapping("/client/{clientId}")
    public ResponseEntity<?> getShipmentsByClient(@PathVariable Long clientId, Authentication auth) {
        boolean isAdmin = auth.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));

        if (!isAdmin) {
            Long authId = (Long) auth.getPrincipal();          // authId din token
            Long myClientId = userLookup.resolveClientId(authId); // traducere -> id user-service
            if (myClientId == null || !myClientId.equals(clientId)) {
                return ResponseEntity.status(403).body(Map.of("error", "Acces interzis"));
            }
        }
        return ResponseEntity.ok(shipmentService.getShipmentsByClientId(clientId));
    }

    // Dosare filtrate dupa status
    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/status/{status}")
    public List<ShipmentEntity> getShipmentsByStatus(@PathVariable String status) {
        return shipmentService.getShipmentsByStatus(status.toUpperCase());
    }

    // Un dosar specific clientul vede DOAR dosarul lui, adminul pe oricare.
    @GetMapping("/{id}")
    public ResponseEntity<?> getShipmentById(@PathVariable Long id, Authentication auth) {
        var shipmentOpt = shipmentService.getShipmentById(id);
        if (shipmentOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Dosar negasit cu ID: " + id));
        }
        ShipmentEntity shipment = shipmentOpt.get();

        boolean isAdmin = auth.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
        if (!isAdmin) {
            Long authId = (Long) auth.getPrincipal();
            Long myClientId = userLookup.resolveClientId(authId);
            if (myClientId == null || !myClientId.equals(shipment.getClientId())) {
                return ResponseEntity.status(403).body(Map.of("error", "Acces interzis"));
            }
        }
        return ResponseEntity.ok(shipment);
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
    @PreAuthorize("hasRole('ADMIN')")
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

    @PreAuthorize("hasRole('ADMIN')")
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
    @PreAuthorize("hasRole('ADMIN')")
    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteShipment(@PathVariable Long id) {
        if (shipmentService.deleteShipment(id)) {
            return ResponseEntity.noContent().build();
        }
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("error", "Dosar negasit cu ID: " + id));
    }
}
