package br.com.vinisantosdev.satindex.web

import org.springframework.beans.factory.ObjectProvider
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository
import org.springframework.security.oauth2.core.oidc.user.OidcUser
import org.springframework.security.web.csrf.CsrfToken
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RestController

@RestController
class SessionController(private val clients: ObjectProvider<ClientRegistrationRepository>) {
    data class SessionInfo(val loginEnabled: Boolean, val authenticated: Boolean, val csrfToken: String?)
    data class Identity(val issuer: String, val subject: String)

    @GetMapping("/api/session")
    fun session(@AuthenticationPrincipal user: OidcUser?, csrf: CsrfToken) =
        SessionInfo(clients.ifAvailable != null, user != null, if (user != null) csrf.token else null)

    @GetMapping("/api/sync/identity")
    fun identity(@AuthenticationPrincipal user: OidcUser) =
        Identity(user.idToken.issuer.toString(), user.subject)
}
