package br.com.vinisantosdev.satindex.config

import jakarta.servlet.http.HttpServletResponse
import org.springframework.beans.factory.ObjectProvider
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository
import jakarta.servlet.DispatcherType
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.http.HttpMethod
import org.springframework.security.config.annotation.web.builders.HttpSecurity
import org.springframework.security.web.SecurityFilterChain

@Configuration
class SecurityConfig {
    @Bean
    fun security(http: HttpSecurity, clients: ObjectProvider<ClientRegistrationRepository>): SecurityFilterChain {
        http.authorizeHttpRequests { rules ->
            rules.dispatcherTypeMatchers(DispatcherType.ERROR, DispatcherType.FORWARD).permitAll()
                .requestMatchers(
                    HttpMethod.GET,
                    "/",
                    "/index.html",
                    "/ajuda.html",
                    "/api/support",
                    "/favicon.ico",
                    "/js/**",
                    "/app.js",
                    "/receipts.js",
                    "/receipt-parser.js",
                    "/ocr/**",
                    "/style.css",
                    "/api/market",
                    "/api/market/btc/history",
                    "/api/session",
                    "/health"
                ).permitAll()
                .requestMatchers("/api/sync/**").authenticated()
                .anyRequest().denyAll()
        }
        http.requestCache { it.disable() }
        http.exceptionHandling { it.authenticationEntryPoint { _, response, _ ->
            response.sendError(HttpServletResponse.SC_UNAUTHORIZED)
        } }
        if (clients.ifAvailable != null) {
            http.oauth2Login { login ->
                login.defaultSuccessUrl("/", true).failureUrl("/?login=failed")
            }
        }
        http.logout { logout ->
            logout.logoutUrl("/api/logout").logoutSuccessHandler { _, response, _ ->
                response.status = HttpServletResponse.SC_NO_CONTENT
            }
        }
        http.headers { h -> h.contentSecurityPolicy { it.policyDirectives("default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self'; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'") } }
        return http.build()
    }
}
