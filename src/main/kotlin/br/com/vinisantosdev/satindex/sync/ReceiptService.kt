package br.com.vinisantosdev.satindex.sync

import com.fasterxml.jackson.databind.ObjectMapper
import org.springframework.context.annotation.Profile
import org.springframework.http.HttpStatus
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Isolation
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.server.ResponseStatusException
import java.security.MessageDigest
import java.sql.ResultSet
import java.time.Clock
import java.time.LocalDate
import java.time.ZoneId
import java.util.UUID

@Service
@Profile("sync")
class ReceiptService(
    private val jdbc: JdbcTemplate,
    private val mapper: ObjectMapper,
    private val clock: Clock
) {
    private fun ownerId(owner: ReceiptOwner): Long? = jdbc.query(
        "SELECT id FROM satindex_users WHERE issuer = ? AND subject = ?",
        { rs, _ -> rs.getLong("id") }, owner.issuer, owner.subject
    ).firstOrNull()

    private fun receipt(rs: ResultSet, ownerId: Long): SavedReceipt {
        val id = rs.getObject("id", UUID::class.java)
        val items = jdbc.query(
            "SELECT * FROM receipt_items WHERE owner_id = ? AND receipt_id = ? ORDER BY position",
            { row, _ -> ReceiptItem(row.getString("name"), row.getBigDecimal("quantity"),
                row.getBigDecimal("total"), row.getString("product"), row.getString("unit"),
                row.getBigDecimal("pack_size")) }, ownerId, id
        )
        return SavedReceipt(id, rs.getObject("purchase_date", LocalDate::class.java),
            rs.getBigDecimal("btc_price"), rs.getTimestamp("created_at").toInstant(),
            rs.getLong("version"), items)
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    fun list(owner: ReceiptOwner, cursor: UUID?, limit: Int): ReceiptPage {
        val ownerId = ownerId(owner) ?: return ReceiptPage(emptyList(), null)
        val query = "SELECT * FROM receipts WHERE owner_id = ?" +
            (if (cursor != null) " AND id > ?" else "") + " ORDER BY id LIMIT ?"
        val parameters = mutableListOf<Any>(ownerId)
        if (cursor != null) parameters.add(cursor)
        parameters.add(limit + 1)
        val result = jdbc.query(query, { rs, _ -> receipt(rs, ownerId) }, *parameters.toTypedArray())
        val page = result.take(limit)
        return ReceiptPage(page, if (result.size > limit) page.last().id else null)
    }

    @Transactional
    fun save(owner: ReceiptOwner, id: UUID, input: ReceiptWrite): SavedReceipt {
        if (input.date.isAfter(LocalDate.now(clock.withZone(ZoneId.of("America/Sao_Paulo"))))) {
            throw ResponseStatusException(HttpStatus.BAD_REQUEST, "Data futura")
        }
        // Normaliza os decimais antes do hash para reconhecer reenvios equivalentes.
        val body = input.copy(btcPrice = input.btcPrice?.stripTrailingZeros(), items = input.items.map { value ->
            val it = value ?: throw ResponseStatusException(HttpStatus.BAD_REQUEST, "Item inválido")
            it.copy(name = it.name.trim(), product = it.product?.trim()?.ifEmpty { null },
                qty = it.qty.stripTrailingZeros(), total = it.total.stripTrailingZeros(),
                packSize = it.packSize?.stripTrailingZeros())
        })
        val hash = MessageDigest.getInstance("SHA-256").digest(mapper.writeValueAsBytes(body))
            .joinToString("") { "%02x".format(it) }
        jdbc.update("INSERT INTO satindex_users(issuer, subject) VALUES (?, ?) ON CONFLICT DO NOTHING",
            owner.issuer, owner.subject)
        val ownerId = requireNotNull(ownerId(owner))
        if (body.version == 0L) {
            val created = jdbc.update(
                """INSERT INTO receipts(owner_id, id, purchase_date, btc_price, version, payload_hash)
                   VALUES (?, ?, ?, ?, 1, ?) ON CONFLICT DO NOTHING""",
                ownerId, id, body.date, body.btcPrice, hash
            )
            if (created == 1) {
                replaceItems(ownerId, id, body.items.filterNotNull())
                return find(ownerId, id)
            }
        }
        val current = jdbc.query(
            "SELECT version, payload_hash FROM receipts WHERE owner_id = ? AND id = ? FOR UPDATE",
            { rs, _ -> rs.getLong("version") to rs.getString("payload_hash") }, ownerId, id
        ).firstOrNull() ?: throw ResponseStatusException(HttpStatus.NOT_FOUND)
        // Um timeout após o commit pode levar o cliente a repetir a mesma operação.
        if (current.first == body.version + 1 && current.second == hash) return find(ownerId, id)
        if (current.first != body.version || body.version == 0L) {
            throw ResponseStatusException(HttpStatus.CONFLICT, "Nota alterada em outro dispositivo")
        }
        jdbc.update(
            "UPDATE receipts SET purchase_date = ?, btc_price = ?, version = version + 1, payload_hash = ? WHERE owner_id = ? AND id = ?",
            body.date, body.btcPrice, hash, ownerId, id
        )
        replaceItems(ownerId, id, body.items.filterNotNull())
        return find(ownerId, id)
    }

    private fun find(ownerId: Long, id: UUID): SavedReceipt = jdbc.query(
        "SELECT * FROM receipts WHERE owner_id = ? AND id = ?",
        { rs, _ -> receipt(rs, ownerId) }, ownerId, id
    ).first()

    private fun replaceItems(ownerId: Long, id: UUID, items: List<ReceiptItem>) {
        jdbc.update("DELETE FROM receipt_items WHERE owner_id = ? AND receipt_id = ?", ownerId, id)
        jdbc.batchUpdate(
            """INSERT INTO receipt_items(owner_id, receipt_id, position, name, quantity, total, product, unit, pack_size)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            items.mapIndexed { index, item ->
                arrayOf<Any?>(ownerId, id, index, item.name, item.qty, item.total, item.product, item.unit, item.packSize)
            }
        )
    }
}
