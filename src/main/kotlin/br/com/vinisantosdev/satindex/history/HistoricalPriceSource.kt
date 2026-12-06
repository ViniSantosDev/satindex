package br.com.vinisantosdev.satindex.history

import java.time.LocalDate

interface HistoricalPriceSource {

    fun findByDate(date: LocalDate): HistoricalPrice
}