package br.com.vinisantosdev.satindex.market.infrastructure

import br.com.vinisantosdev.satindex.domain.BitcoinQuote
import br.com.vinisantosdev.satindex.domain.PricePoint
import br.com.vinisantosdev.satindex.history.HistoricalPrice
import br.com.vinisantosdev.satindex.history.HistoricalPriceSource
import br.com.vinisantosdev.satindex.usecase.BitcoinMarketUsecase
import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Component
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter


private const val BRL_DAYS_365 = "/coins/bitcoin/market_chart?vs_currency=brl&days=365"
private const val BITCOIN_VS_CURRENCIES_BRL_INCLUDE_LAST_UPDATED_AT_TRUE =
    "/simple/price?ids=bitcoin&vs_currencies=brl&include_last_updated_at=true"
private const val BITCOIN = "bitcoin"
private const val BRL = "brl"
private const val LAST_UPDATED_AT = "last_updated_at"

@Component
class CoinGeckoClient(
    private val http: JsonHttpClient,
    @Value("\${market.coingecko.api-key}") private val apiKey: String
) : BitcoinMarketUsecase, HistoricalPriceSource {
    private val base = "https://api.coingecko.com/api/v3"
    private val headers get() = if (apiKey.isBlank()) emptyMap() else mapOf("x-cg-demo-api-key" to apiKey)

    override fun history(): List<PricePoint> =
        http.get("$base$BRL_DAYS_365", headers)
            .path("prices").map { row ->
                PricePoint(
                    Instant.ofEpochMilli(row[0].asLong()).atOffset(ZoneOffset.UTC).toLocalDate().toString(),
                    row[1].decimalValue()
                )
            }.filter { it.brl.signum() > 0 }.distinctBy { it.date }

    override fun spot(): BitcoinQuote {
        val spot = http.get("$base$BITCOIN_VS_CURRENCIES_BRL_INCLUDE_LAST_UPDATED_AT_TRUE", headers).path(BITCOIN)
        val price = spot.path(BRL).decimalValue()
        val timestamp = spot.path(LAST_UPDATED_AT).asLong()
        check(price.signum() > 0 && timestamp > 0)
        return BitcoinQuote(price, Instant.ofEpochSecond(timestamp))
    }

    override fun findByDate(date: LocalDate): HistoricalPrice {

        val formattedDate = date.format(
            DateTimeFormatter.ofPattern("dd-MM-yyyy")
        )

        val url = "$base/coins/bitcoin/history" +
                "?date=$formattedDate&localization=false"

        val response = http.get(url, headers)

        val priceNode = response
            .path("market_data")
            .path("current_price")
            .path("brl")

        check(priceNode.isNumber) {
            "Cotação histórica não encontrada para $date"
        }

        val price = priceNode.decimalValue()

        check(price.signum() > 0) {
            "Cotação histórica inválida para $date"
        }

        return HistoricalPrice(
            date = date,
            btcPrice = price,
            source = "CoinGecko"
        )
    }
}
