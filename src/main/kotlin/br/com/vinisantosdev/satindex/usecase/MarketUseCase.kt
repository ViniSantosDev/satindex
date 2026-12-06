package br.com.vinisantosdev.satindex.usecase

import br.com.vinisantosdev.satindex.exception.MarketUnavailableException
import br.com.vinisantosdev.satindex.domain.Market
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import java.time.Clock
import java.time.Duration
import java.time.Instant


@Service
class MarketUseCase(
    private val bitcoin: BitcoinMarketUsecase,
    private val inflation: InflationSourceUseCase,
    private val clock: Clock
) {
    private val logger = LoggerFactory.getLogger(javaClass)
    private var cached: Market? = null
    private var fetched: Instant? = null
    private var attempted: Instant? = null

    @Synchronized
    fun market(): Market {
        val now = clock.instant()
        if (fetched?.let { Duration.between(it, now) < Duration.ofMinutes(15) } == true) cached?.let { return it }
        if (attempted?.let { Duration.between(it, now) < Duration.ofMinutes(1) } == true) return fallback()
        attempted = now
        return try {
            val prices = bitcoin.history()
            val spot = bitcoin.spot()
            check(prices.isNotEmpty() && spot.price.signum() > 0)
            val ipca = inflation.monthly()
            check(ipca.isNotEmpty())
            Market(spot.price, spot.updatedAt.toString(), prices, ipca).also {
                cached = it
                fetched = clock.instant()
            }
        } catch (e: InterruptedException) {
            Thread.currentThread().interrupt()
            fallback()
        } catch (e: Exception) {
            logger.warn("Falha ao atualizar mercado", e)
            fallback()
        }
    }

    private fun fallback(): Market = cached?.copy(stale = true) ?: throw MarketUnavailableException()
}
