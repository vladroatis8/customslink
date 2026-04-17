package ro.customslink.document_service.model;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "taric_codes", indexes = {
    @Index(name = "idx_taric_code", columnList = "code"),
    @Index(name = "idx_taric_description", columnList = "description")
})
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TaricCode {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String code;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String description;

    @Column(columnDefinition = "TEXT")
    private String descriptionEn;

    private Integer level;
    private String parentCode;
}
