package br.com.vinisantosdev.satindex.history

import java.math.BigDecimal
import java.time.LocalDate

data class HistoricalPriceResponse(
    val date: LocalDate,
    val btcPrice: BigDecimal,
    val currency: String,
    val source: String
) {

    companion object {

        fun from(price: HistoricalPrice) =
            HistoricalPriceResponse(
                date = price.date,
                btcPrice = price.btcPrice,
                currency = price.currency,
                source = price.source
            )
    }
}