package ro.customslink.document_service.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ro.customslink.document_service.model.TaricCode;
import java.util.List;

public interface TaricCodeRepository extends JpaRepository<TaricCode, Long> {

    List<TaricCode> findByCodeStartingWith(String codePrefix);

    @Query("SELECT t FROM TaricCode t WHERE " +
           "LOWER(t.description) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(t.descriptionEn) LIKE LOWER(CONCAT('%', :keyword, '%'))")
    List<TaricCode> searchByKeyword(@Param("keyword") String keyword);

    List<TaricCode> findByLevel(Integer level);
    List<TaricCode> findByParentCode(String parentCode);
}
