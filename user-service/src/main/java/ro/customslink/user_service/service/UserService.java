package ro.customslink.user_service.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import ro.customslink.user_service.entity.UserEntity;
import ro.customslink.user_service.repository.UserRepository;

import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Slf4j
public class UserService {

    private final UserRepository userRepository;

    public List<UserEntity> getAllUsers() {
        return userRepository.findAll();
    }

    public List<UserEntity> getAllClients() {
        return userRepository.findByRole("CLIENT");
    }

    public Optional<UserEntity> getUserById(Long id) {
        return userRepository.findById(id);
    }

    public Optional<UserEntity> getUserByAuthId(Long authId) {
        return userRepository.findByAuthId(authId);
    }

    public UserEntity createUser(UserEntity user) {
        if (userRepository.existsByUsername(user.getUsername())) {
            throw new IllegalArgumentException("Username-ul exista deja: " + user.getUsername());
        }

        if (user.getCui() != null && !user.getCui().isBlank()
                && userRepository.existsByCui(user.getCui())) {
            throw new IllegalArgumentException("CUI-ul exista deja: " + user.getCui());
        }

        UserEntity saved = userRepository.save(user);
        log.info("User creat: {} (rol: {}, tip: {})", saved.getUsername(), saved.getRole(), saved.getClientType());
        return saved;
    }

    public UserEntity updateUser(Long id, UserEntity newDetails) {
        UserEntity existing = userRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("User negasit cu ID: " + id));

        if (newDetails.getUsername() != null) existing.setUsername(newDetails.getUsername());
        if (newDetails.getRole() != null) existing.setRole(newDetails.getRole());
        if (newDetails.getClientType() != null) existing.setClientType(newDetails.getClientType());
        if (newDetails.getCompanyName() != null) existing.setCompanyName(newDetails.getCompanyName());
        if (newDetails.getCui() != null) existing.setCui(newDetails.getCui());
        if (newDetails.getRegCom() != null) existing.setRegCom(newDetails.getRegCom());
        if (newDetails.getFullName() != null) existing.setFullName(newDetails.getFullName());
        if (newDetails.getEmail() != null) existing.setEmail(newDetails.getEmail());
        if (newDetails.getPhone() != null) existing.setPhone(newDetails.getPhone());
        if (newDetails.getAddress() != null) existing.setAddress(newDetails.getAddress());
        if (newDetails.getCity() != null) existing.setCity(newDetails.getCity());
        if (newDetails.getCounty() != null) existing.setCounty(newDetails.getCounty());
        if (newDetails.getCountry() != null) existing.setCountry(newDetails.getCountry());
        if (newDetails.getEoriNumber() != null) existing.setEoriNumber(newDetails.getEoriNumber());
        if (newDetails.getNotes() != null) existing.setNotes(newDetails.getNotes());

        UserEntity updated = userRepository.save(existing);
        log.info("User actualizat: {} (ID: {})", updated.getUsername(), updated.getId());
        return updated;
    }
    public UserEntity updateSelfProfile(Long id, String newEmail, String newPhone) {
        UserEntity existing = userRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("User negasit cu ID: " + id));

        if (newEmail != null) {
            existing.setEmail(newEmail.isBlank() ? null : newEmail.trim());
        }
        if (newPhone != null) {
            existing.setPhone(newPhone.isBlank() ? null : newPhone.trim());
        }

        UserEntity updated = userRepository.save(existing);
        log.info("Self-profile actualizat pentru user: {} (email: {}, phone: {})",
                updated.getUsername(), updated.getEmail(), updated.getPhone());
        return updated;
    }

    public boolean deleteUser(Long id) {
        if (userRepository.existsById(id)) {
            userRepository.deleteById(id);
            log.info("User sters cu ID: {}", id);
            return true;
        }
        return false;
    }
}
