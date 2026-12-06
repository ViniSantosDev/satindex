package br.com.vinisantosdev.satindex.usecase

import br.com.vinisantosdev.satindex.domain.BitcoinQuote
import br.com.vinisantosdev.satindex.domain.PricePoint

interface BitcoinMarketUsecase {
    fun history(): List<PricePoint>
    fun spot(): BitcoinQuote
}