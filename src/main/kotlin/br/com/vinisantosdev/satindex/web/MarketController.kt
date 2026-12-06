package br.com.vinisantosdev.satindex.web

import br.com.vinisantosdev.satindex.history.HistoricalPriceResponse
import br.com.vinisantosdev.satindex.history.HistoricalPriceService
import br.com.vinisantosdev.satindex.usecase.MarketUseCase
import org.springframework.format.annotation.DateTimeFormat
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import java.time.LocalDate

@RestController
@RequestMapping("/api/market")
class MarketController(private val service: MarketUseCase, private val historicalPriceService: HistoricalPriceService) {

    @GetMapping
    fun market() = service.market()

    @GetMapping("/btc/history")
    fun getHistoricalPrice(
        @RequestParam
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
        date: LocalDate
    ): HistoricalPriceResponse {

        return HistoricalPriceResponse.from(
            historicalPriceService.findByDate(date)
        )
    }
}
