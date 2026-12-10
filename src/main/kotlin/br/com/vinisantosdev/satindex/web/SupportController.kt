package br.com.vinisantosdev.satindex.web

import org.springframework.beans.factory.annotation.Value
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RestController

@RestController
class SupportController(@Value("\${SUPPORT_EMAIL:}") address: String) {
    private val email = address.trim().takeIf {
        it.matches(Regex("[a-zA-Z0-9._+-]+@[a-zA-Z0-9-]+(?:\\.[a-zA-Z0-9-]+)+"))
    }

    @GetMapping("/api/support")
    fun contact() = mapOf("email" to email)
}
