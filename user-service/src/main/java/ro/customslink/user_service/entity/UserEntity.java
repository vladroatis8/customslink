package ro.customslink.user_service.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String username;

    @Column(nullable = false)
    private String role; // ADMIN sau CLIENT

    // === Date firma/persoana ===
    @Column(name = "client_type")
    private String clientType; // COMPANY sau INDIVIDUAL

    @Column(name = "company_name")
    private String companyName; // Numele firmei (daca e firma)

    @Column(name = "cui")
    private String cui; // Cod Unic de Inregistrare

    @Column(name = "reg_com")
    private String regCom; // Nr. Registrul Comertului (ex: J12/345/2020)

    @Column(name = "full_name")
    private String fullName; // Numele complet (persoana fizica sau contact firma)

    private String email;
    private String phone;
    private String address;
    private String city;
    private String county; // judet
    private String country;

    @Column(name = "eori_number")
    private String eoriNumber; // Numar EORI (obligatoriu pt operatiuni vamale in UE)

    // ID-ul din auth-service (legatura intre cele 2 microservicii)
    @Column(name = "auth_id", unique = true)
    private Long authId;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes; // Note interne ale comisionarului despre client
}
