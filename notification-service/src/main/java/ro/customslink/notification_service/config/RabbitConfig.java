package ro.customslink.notification_service.config;

import org.springframework.amqp.core.*;
import org.springframework.amqp.support.converter.DefaultJackson2JavaTypeMapper;
import org.springframework.amqp.support.converter.Jackson2JavaTypeMapper;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Config RabbitMQ — partea de CONSUMER.
 *
 * Aici declaram cozile si le legam la exchange-ul fanout publicat de document-service.
 * Exchange-ul are ACELASI nume ca in document-service ("document.finalized.exchange"),
 * altfel cele doua servicii n-ar vorbi pe acelasi canal.
 */
@Configuration
public class RabbitConfig {

    public static final String EXCHANGE    = "document.finalized.exchange";
    public static final String SMS_QUEUE   = "sms.queue";
    public static final String INAPP_QUEUE = "inapp.queue";

    @Bean
    public FanoutExchange documentFinalizedExchange() {
        return new FanoutExchange(EXCHANGE);
    }

    @Bean
    public Queue smsQueue() { return new Queue(SMS_QUEUE, true); }   // durable

    @Bean
    public Queue inappQueue() { return new Queue(INAPP_QUEUE, true); }

    @Bean
    public Binding smsBinding(Queue smsQueue, FanoutExchange documentFinalizedExchange) {
        return BindingBuilder.bind(smsQueue).to(documentFinalizedExchange);
    }

    @Bean
    public Binding inappBinding(Queue inappQueue, FanoutExchange documentFinalizedExchange) {
        return BindingBuilder.bind(inappQueue).to(documentFinalizedExchange);
    }

    /**
     * Converter JSON pentru consumer.
     *
     * IMPORTANT: document-service trimite in header (__TypeId__) numele complet
     * al clasei lui — "ro.customslink.document_service.event.DocumentFinalizedEvent".
     * Clasa noastra e in ALT pachet (notification_service), deci daca am lasa
     * default-ul, deserializarea ar arunca ClassNotFoundException.
     *
     * Solutia: TypePrecedence.INFERRED — converterul ignora header-ul si foloseste
     * tipul din parametrul metodei @RabbitListener (DocumentFinalizedEvent de la noi).
     */
    @Bean
    public MessageConverter jsonMessageConverter() {
        Jackson2JsonMessageConverter converter = new Jackson2JsonMessageConverter();
        DefaultJackson2JavaTypeMapper typeMapper = new DefaultJackson2JavaTypeMapper();
        typeMapper.setTypePrecedence(Jackson2JavaTypeMapper.TypePrecedence.INFERRED);
        typeMapper.setTrustedPackages("*");
        converter.setJavaTypeMapper(typeMapper);
        return converter;
    }
}
