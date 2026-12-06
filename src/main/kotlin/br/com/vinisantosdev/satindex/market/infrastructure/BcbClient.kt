package br.com.vinisantosdev.satindex.market.infrastructure

import br.com.vinisantosdev.satindex.domain.InflationPoint
import br.com.vinisantosdev.satindex.usecase.InflationSourceUseCase
import org.springframework.stereotype.Component
import java.time.LocalDate
import java.time.format.DateTimeFormatter

private const val HTTPS_API_BCB_GOV_BR_DADOS_SERIE_BCDATA_SGS_433_DADOS_ULTIMOS_20_FORMATO_JSON = "https://api.bcb.gov.br/dados/serie/bcdata.sgs.433/dados/ultimos/20?formato=json"

@Component
class BcbClient(private val http: JsonHttpClient) : InflationSourceUseCase {
    override fun monthly(): List<InflationPoint> =
        http.get(HTTPS_API_BCB_GOV_BR_DADOS_SERIE_BCDATA_SGS_433_DADOS_ULTIMOS_20_FORMATO_JSON)
            .map { row -> InflationPoint(LocalDate.parse(row["data"].asText(), DateTimeFormatter.ofPattern("dd/MM/yyyy")).toString(), row["valor"].asText().replace(',', '.').toBigDecimal()) }
            .sortedBy { it.date }
}
