package br.com.vinisantosdev.satindex

import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.oidcLogin
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.*

@SpringBootTest(properties = [
    "spring.security.oauth2.client.registration.google.client-id=test-client",
    "spring.security.oauth2.client.registration.google.client-secret=test-secret"
])
@AutoConfigureMockMvc
class SessionTest(@Autowired val mvc: MockMvc) {
    @Test fun visitorCanUsePublicAppAndStartLogin() {
        mvc.perform(get("/index.html")).andExpect(status().isOk)
        mvc.perform(get("/api/session")).andExpect(status().isOk)
            .andExpect(jsonPath("$.loginEnabled").value(true))
            .andExpect(jsonPath("$.authenticated").value(false))
        mvc.perform(get("/api/sync/identity")).andExpect(status().isUnauthorized)
        mvc.perform(get("/oauth2/authorization/google")).andExpect(status().is3xxRedirection)
            .andExpect(header().string("Location", org.hamcrest.Matchers.startsWith("https://accounts.google.com/")))
    }

    @Test fun identityComesFromValidatedPrincipal() {
        val login = oidcLogin().idToken { it.issuer("https://accounts.google.com").subject("user-123") }
        mvc.perform(get("/api/sync/identity").with(login)).andExpect(status().isOk)
            .andExpect(jsonPath("$.issuer").value("https://accounts.google.com"))
            .andExpect(jsonPath("$.subject").value("user-123"))
        mvc.perform(get("/api/session").with(login))
            .andExpect(jsonPath("$.csrfToken").isString)
    }

    @Test fun logoutRequiresCsrf() {
        mvc.perform(post("/api/logout").with(oidcLogin())).andExpect(status().isForbidden)
        mvc.perform(post("/api/logout").with(oidcLogin()).with(csrf())).andExpect(status().isNoContent)
    }
}
