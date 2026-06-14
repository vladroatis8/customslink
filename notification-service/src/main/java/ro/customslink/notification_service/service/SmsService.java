package ro.customslink.notification_service.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import com.twilio.Twilio;
import com.twilio.rest.api.v2010.account.Message;
import com.twilio.type.PhoneNumber;

@Service
public class SmsService {

    private static final Logger log = LoggerFactory.getLogger(SmsService.class);

    @Value("${twilio.account-sid}") private String accountSid;
    @Value("${twilio.auth-token}")  private String authToken;
    @Value("${twilio.from-number}") private String fromNumber;

    public void sendSms(String toPhone, String message) {
        if (accountSid == null || accountSid.isBlank()) {
            log.info("[SMS SIMULAT] Catre {} -> {}", toPhone, message);
            return;
        }
        Twilio.init(accountSid, authToken);
        Message.creator(
                new PhoneNumber(toE164(toPhone)),   // catre
                new PhoneNumber(fromNumber),         // de la
                message
        ).create();
        log.info("SMS trimis catre {}", toPhone);
    }

    // 07xxxxxxxx -> +407xxxxxxxx (format international cerut de Twilio)
    private String toE164(String phone) {
        String p = phone.replaceAll("\\s+", "");
        if (p.startsWith("+")) return p;
        if (p.startsWith("0")) return "+40" + p.substring(1);  // Romania
        return "+" + p;
    }
}
