package br.com.vinisantosdev.satindex.history

import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.web.server.ResponseStatusException
import org.springframework.http.HttpStatus
import java.time.Clock
import java.time.LocalDate
import java.time.ZoneId
import java.util.concurrent.ConcurrentHashMap

@Service
class HistoricalPriceService(
    private val history: HistoricalPriceSource,
    private val clock: Clock
) {

    private val logger = LoggerFactory.getLogger(javaClass)

    private val cache =
        ConcurrentHashMap<LocalDate, HistoricalPrice>()

    fun findByDate(date: LocalDate): HistoricalPrice {

        val today = LocalDate.now(
            clock.withZone(ZoneId.of("America/Sao_Paulo"))
        )

        if (date.isAfter(today)) {
            throw ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "A data não pode estar no futuro"
            )
        }

        if (date.isBefore(today.minusDays(365))) {
            throw ResponseStatusException(
                HttpStatus.UNPROCESSABLE_ENTITY,
                "Data fora do histórico disponível"
            )
        }

        // Não manter indefinidamente a cotação do dia atual.
        if (date == today) {
            return fetchPrice(date)
        }

        return cache.computeIfAbsent(date) {
            fetchPrice(it)
        }
    }

    private fun fetchPrice(date: LocalDate): HistoricalPrice {
        return try {
            logger.info("Consultando cotação BTC para {}", date)

            history.findByDate(date)

        } catch (exception: InterruptedException) {
            Thread.currentThread().interrupt()

            throw ResponseStatusException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "Consulta interrompida",
                exception
            )

        } catch (exception: Exception) {
            logger.error(
                "Falha ao consultar cotação BTC para {}",
                date,
                exception
            )

            throw ResponseStatusException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "Cotação histórica indisponível",
                exception
            )
        }
    }
}