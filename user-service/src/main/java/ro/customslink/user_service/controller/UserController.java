package ro.customslink.user_service.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import ro.customslink.user_service.entity.UserEntity;
import ro.customslink.user_service.service.UserService;
import org.springframework.security.core.Authentication;
import org.springframework.security.access.prepost.PreAuthorize;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/users")
@CrossOrigin(origins = "*")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping
    public List<UserEntity> getAllUsers() {
        return userService.getAllUsers();
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/clients")
    public List<UserEntity> getAllClients() {
        return userService.getAllClients();
    }

    @PreAuthorize("hasRole('ADMIN')")

    @GetMapping("/{id}")
    public ResponseEntity<?> getUserById(@PathVariable Long id) {
        return userService.getUserById(id)
                .map(user -> ResponseEntity.ok((Object) user))
                .orElse(ResponseEntity.status(HttpStatus.NOT_FOUND)
                        .body(Map.of("error", "User negasit cu ID: " + id)));
    }

    @GetMapping("/by-auth/{authId}")
    public ResponseEntity<?> getUserByAuthId(@PathVariable Long authId, Authentication authentication) {
            boolean isAdmin = authentication.getAuthorities().stream()
                    .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
            Long myAuthId = (Long) authentication.getPrincipal();
            if (!isAdmin && !authId.equals(myAuthId)) {
                return ResponseEntity.status(403).body(Map.of("error", "Acces interzis"));
            }
            return userService.getUserByAuthId(authId)
                    .map(user -> ResponseEntity.ok((Object) user))
                    .orElse(ResponseEntity.status(HttpStatus.NOT_FOUND)
                            .body(Map.of("error", "User negasit cu authId: " + authId)));
        }

    @PreAuthorize("hasRole('ADMIN')")

    @PostMapping
    public ResponseEntity<?> createUser(@RequestBody UserEntity user) {
        try {
            UserEntity saved = userService.createUser(user);
            return ResponseEntity.status(HttpStatus.CREATED).body(saved);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("error", e.getMessage()));
        }
    }

    @PreAuthorize("hasRole('ADMIN')")

    @PutMapping("/{id}")
    public ResponseEntity<?> updateUser(@PathVariable Long id, @RequestBody UserEntity newDetails) {
        try {
            UserEntity updated = userService.updateUser(id, newDetails);
            return ResponseEntity.ok(updated);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", e.getMessage()));
        }
    }

    @PreAuthorize("hasRole('ADMIN')")
    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteUser(@PathVariable Long id) {
        if (userService.deleteUser(id)) {
            return ResponseEntity.noContent().build();
        }
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("error", "User negasit cu ID: " + id));
    }
    @GetMapping("/me")
    public ResponseEntity<?> getCurrentUser(Authentication authentication) {
        if (authentication == null || authentication.getPrincipal() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Neautentificat"));
        }

        Long authId = (Long) authentication.getPrincipal();

        return userService.getUserByAuthId(authId)
                .map(user -> ResponseEntity.ok((Object) user))
                .orElse(ResponseEntity.status(HttpStatus.NOT_FOUND)
                        .body(Map.of("error", "Profil negasit pentru user-ul curent")));
    }

    /**
     * PUT /users/me
     * Permite user-ului autentificat sa-si modifice date de profil.
     * Pentru siguranta, acceptam DOAR email si phone — nu permitem
     * modificarea CUI, EORI, username, role, authId etc.
     */
    @PutMapping("/me")
    public ResponseEntity<?> updateCurrentUser(
            @RequestBody UserEntity newDetails,
            Authentication authentication) {
        if (authentication == null || authentication.getPrincipal() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Neautentificat"));
        }

        Long authId = (Long) authentication.getPrincipal();

        try {
            UserEntity existing = userService.getUserByAuthId(authId)
                    .orElseThrow(() -> new IllegalArgumentException("Profil negasit"));

            UserEntity updated = userService.updateSelfProfile(
                    existing.getId(),
                    newDetails.getEmail(),
                    newDetails.getPhone()
            );
            return ResponseEntity.ok(updated);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", e.getMessage()));
        }
    }
    @GetMapping("/internal/by-auth/{authId}")
    public ResponseEntity<?> getUserByAuthIdInternal(@PathVariable Long authId) {
        return userService.getUserByAuthId(authId)
                .map(u -> ResponseEntity.ok((Object) u))
                .orElse(ResponseEntity.status(404).body(Map.of("error", "User negasit cu authId: " + authId)));
    }

    @GetMapping("/internal/{id}/phone")
    public ResponseEntity<?> getPhoneInternal(@PathVariable Long id) {
        return userService.getUserById(id)
                .map(u -> ResponseEntity.ok((Object) Map.of(
                        "phone", u.getPhone() == null ? "" : u.getPhone())))
                .orElse(ResponseEntity.status(HttpStatus.NOT_FOUND)
                        .body(Map.of("error", "User negasit cu ID: " + id)));
    }
}
