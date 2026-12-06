package br.com.vinisantosdev.satindex.domain

import java.math.BigDecimal
import java.time.Instant

data class BitcoinQuote(val price: BigDecimal, val updatedAt: Instant)
