package br.com.vinisantosdev.satindex.exception

import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.*

@RestControllerAdvice
class MarketExceptionHandler {
    @ExceptionHandler(MarketUnavailableException::class)
    @ResponseStatus(HttpStatus.SERVICE_UNAVAILABLE)
    fun unavailable() = mapOf("code" to "MARKET_UNAVAILABLE", "message" to "Dados temporariamente indisponíveis")
}
