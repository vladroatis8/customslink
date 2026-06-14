package ro.customslink.document_service.config;

import org.springframework.amqp.core.FanoutExchange;
import org.springframework.amqp.rabbit.connection.ConnectionFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Config RabbitMQ — DOAR partea de PUBLISHER.
 *
 * document-service publica evenimentul "declaratie finalizata" pe acest exchange.
 * Cozile (sms.queue, inapp.queue) si consumerii NU mai sunt aici — au fost mutati
 * in notification-service, care le declara si le consuma. Asa fanout-ul devine
 * comunicare ASYNC INTRE microservicii, nu in interiorul aceluiasi serviciu.
 */
@Configuration
public class RabbitConfig {

    public static final String EXCHANGE = "document.finalized.exchange";
    public static final String ANALYSIS_QUEUE = "analysis.queue";

    @Bean
    public org.springframework.amqp.core.Queue analysisQueue() {
        return new org.springframework.amqp.core.Queue(ANALYSIS_QUEUE, true);  // durable
    }
    // Declaram exchange-ul ca sa existe sigur cand publicam (idempotent — daca
    // notification-service l-a creat deja, ramane acelasi).
    @Bean
    public FanoutExchange documentFinalizedExchange() {
        return new FanoutExchange(EXCHANGE);
    }

    // Trimitem mesajele ca JSON (citibil), nu ca obiect serializat Java.
    @Bean
    public MessageConverter jsonMessageConverter() {
        return new Jackson2JsonMessageConverter();
    }

    @Bean
    public RabbitTemplate rabbitTemplate(ConnectionFactory cf, MessageConverter conv) {
        RabbitTemplate t = new RabbitTemplate(cf);
        t.setMessageConverter(conv);
        return t;
    }
}
