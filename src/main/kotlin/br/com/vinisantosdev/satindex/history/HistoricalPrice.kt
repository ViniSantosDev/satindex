package br.com.vinisantosdev.satindex.history

import java.math.BigDecimal
import java.time.LocalDate

data class HistoricalPrice(
    val date: LocalDate,
    val btcPrice: BigDecimal,
    val currency: String = "BRL",
    val source: String
)