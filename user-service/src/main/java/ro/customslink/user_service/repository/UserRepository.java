package ro.customslink.user_service.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ro.customslink.user_service.entity.UserEntity;

import java.util.Optional;
import java.util.List;

public interface UserRepository extends JpaRepository<UserEntity, Long> {
    Optional<UserEntity> findByUsername(String username);
    Optional<UserEntity> findByAuthId(Long authId);
    List<UserEntity> findByRole(String role);
    boolean existsByUsername(String username);
    boolean existsByCui(String cui);
}
