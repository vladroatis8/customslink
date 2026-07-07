package ro.customslink.auth_service.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ro.customslink.auth_service.entity.AuthUser;

import java.util.Optional;

public interface AuthUserRepository extends JpaRepository<AuthUser, Long> {
    Optional<AuthUser> findByUsername(String username);
    boolean existsByUsername(String username);
    boolean existsByRole(String role);
}
