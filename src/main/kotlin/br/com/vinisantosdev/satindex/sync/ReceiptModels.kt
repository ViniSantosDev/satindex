package br.com.vinisantosdev.satindex.sync

import com.fasterxml.jackson.annotation.JsonIgnore
import jakarta.validation.Valid
import jakarta.validation.constraints.*
import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.UUID

data class ReceiptItem(
    @field:NotBlank @field:Size(max = 80) val name: String,
    @field:DecimalMin(value = "0", inclusive = false) @field:DecimalMax("1000000")
    @field:Digits(integer = 7, fraction = 12) val qty: BigDecimal,
    @field:DecimalMin(value = "0", inclusive = false) @field:DecimalMax("100000000")
    @field:Digits(integer = 9, fraction = 12) val total: BigDecimal,
    @field:Size(max = 80) val product: String? = null,
    @field:Pattern(regexp = "kg|g|L|mL|un") val unit: String? = null,
    @field:DecimalMin(value = "0", inclusive = false) @field:DecimalMax("1000000")
    @field:Digits(integer = 7, fraction = 12) val packSize: BigDecimal? = null
) {
    @get:AssertTrue @get:JsonIgnore
    val validMeasure: Boolean get() = (unit == null) == (packSize == null) &&
        (product.isNullOrBlank() || unit != null)
}

data class ReceiptWrite(
    val date: LocalDate,
    @field:DecimalMin(value = "0", inclusive = false) @field:DecimalMax("1000000000000")
    @field:Digits(integer = 13, fraction = 12) val btcPrice: BigDecimal?,
    @field:Size(min = 1, max = 200) @field:Valid val items: List<ReceiptItem?>,
    @field:Min(0) @field:Max(Long.MAX_VALUE - 1) val version: Long
)

data class SavedReceipt(
    val id: UUID,
    val date: LocalDate,
    val btcPrice: BigDecimal?,
    val createdAt: Instant,
    val version: Long,
    val items: List<ReceiptItem>
)

data class ReceiptPage(val receipts: List<SavedReceipt>, val nextCursor: UUID?)
data class ReceiptOwner(val issuer: String, val subject: String)
