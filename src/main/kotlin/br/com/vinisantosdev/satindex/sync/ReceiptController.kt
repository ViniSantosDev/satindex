package br.com.vinisantosdev.satindex.sync

import jakarta.validation.Valid
import jakarta.validation.constraints.Max
import jakarta.validation.constraints.Min
import org.springframework.context.annotation.Profile
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.core.oidc.user.OidcUser
import org.springframework.web.bind.annotation.*
import java.util.UUID

@RestController
@Profile("sync")
@RequestMapping("/api/sync/receipts")
class ReceiptController(private val service: ReceiptService) {
    private fun owner(user: OidcUser) = ReceiptOwner(user.idToken.issuer.toString(), user.subject)

    @GetMapping
    fun list(@AuthenticationPrincipal user: OidcUser,
             @RequestParam(required = false) cursor: UUID?,
             @RequestParam(defaultValue = "50") @Min(1) @Max(100) limit: Int) =
        service.list(owner(user), cursor, limit)

    @PutMapping("/{id}")
    fun save(@AuthenticationPrincipal user: OidcUser, @PathVariable id: UUID,
             @Valid @RequestBody body: ReceiptWrite) = service.save(owner(user), id, body)
}
