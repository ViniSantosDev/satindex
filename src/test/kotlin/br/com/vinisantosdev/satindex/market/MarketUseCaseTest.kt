package br.com.vinisantosdev.satindex.market


import br.com.vinisantosdev.satindex.exception.MarketUnavailableException
import br.com.vinisantosdev.satindex.domain.BitcoinQuote
import br.com.vinisantosdev.satindex.domain.InflationPoint
import br.com.vinisantosdev.satindex.domain.PricePoint
import br.com.vinisantosdev.satindex.usecase.BitcoinMarketUsecase
import br.com.vinisantosdev.satindex.usecase.InflationSourceUseCase
import br.com.vinisantosdev.satindex.usecase.MarketUseCase
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import java.math.BigDecimal
import java.time.*

class MarketUseCaseTest {
    private class MutableClock(var now: Instant = Instant.parse("2026-01-01T00:00:00Z")) : Clock() {
        override fun instant() = now
        override fun getZone(): ZoneId = ZoneOffset.UTC
        override fun withZone(zone: ZoneId): Clock = fixed(now, zone)
    }
    private val clock = MutableClock()
    private var calls = 0
    private var fail = false
    private val bitcoin = object : BitcoinMarketUsecase {
        override fun history(): List<PricePoint> {
            calls++
            check(!fail)
            return listOf(PricePoint("2026-01-01", BigDecimal("250000")))
        }
        override fun spot() = BitcoinQuote(BigDecimal("250000"), clock.instant())
    }
    private val inflation = object : InflationSourceUseCase {
        override fun monthly() = listOf(InflationPoint("2025-12-01", BigDecimal("0.4")))
    }
    private val service = MarketUseCase(bitcoin, inflation, clock)

    @Test fun `cache avoids redundant external calls`() {
        assertEquals(service.market(), service.market())
        assertEquals(1, calls)
    }
    @Test fun `expired cache survives provider failure`() {
        service.market()
        clock.now = clock.now.plusSeconds(901)
        fail = true
        assertTrue(service.market().stale)
        assertTrue(service.market().stale)
        assertEquals(2, calls)
    }
    @Test fun `cold failure is throttled`() {
        fail = true
        repeat(2) { assertThrows<MarketUnavailableException> { service.market() } }
        assertEquals(1, calls)
    }
}
