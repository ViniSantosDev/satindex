package br.com.vinisantosdev.satindex.config

import jakarta.servlet.DispatcherType
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.http.HttpMethod
import org.springframework.security.config.annotation.web.builders.HttpSecurity
import org.springframework.security.web.SecurityFilterChain

@Configuration
class SecurityConfig {
    @Bean
    fun security(http: HttpSecurity): SecurityFilterChain {
        http.authorizeHttpRequests { rules ->
            rules.dispatcherTypeMatchers(DispatcherType.ERROR, DispatcherType.FORWARD).permitAll()
                .requestMatchers(
                    HttpMethod.GET,
                    "/",
                    "/index.html",
                    "/favicon.ico",
                    "/js/**",
                    "/app.js",
                    "/receipts.js",
                    "/receipt-parser.js",
                    "/ocr/**",
                    "/style.css",
                    "/api/market",
                    "/api/market/btc/history",
                    "/health"
                ).permitAll()
                .anyRequest().denyAll()
        }
        http.headers { h -> h.contentSecurityPolicy { it.policyDirectives("default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self'; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'") } }
        return http.build()
    }
}
