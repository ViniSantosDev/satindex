package br.com.vinisantosdev.satindex.usecase

import br.com.vinisantosdev.satindex.domain.InflationPoint

interface InflationSourceUseCase {
    fun monthly(): List<InflationPoint>
}