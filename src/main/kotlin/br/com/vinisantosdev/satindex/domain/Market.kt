package br.com.vinisantosdev.satindex.domain

import java.math.BigDecimal

data class Market(val price: BigDecimal, val updatedAt: String, val history: List<PricePoint>, val ipca: List<InflationPoint>, val stale: Boolean = false)
