package br.com.vinisantosdev.satindex

import com.fasterxml.jackson.databind.ObjectMapper
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.http.MediaType
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.oidcLogin
import org.springframework.test.context.ActiveProfiles
import org.springframework.test.context.DynamicPropertyRegistry
import org.springframework.test.context.DynamicPropertySource
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.*
import java.util.UUID
import java.util.concurrent.Callable
import java.util.concurrent.Executors

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("sync")
@EnabledIfEnvironmentVariable(named = "SATINDEX_TEST_DB_URL", matches = ".+")
class ReceiptSyncTest(
    @Autowired val mvc: MockMvc,
    @Autowired val mapper: ObjectMapper,
    @Autowired val jdbc: JdbcTemplate
) {
    companion object {
        @JvmStatic @DynamicPropertySource
        fun database(registry: DynamicPropertyRegistry) {
            registry.add("spring.datasource.url") { System.getenv("SATINDEX_TEST_DB_URL") }
        }
    }

    @BeforeEach fun clean() {
        jdbc.execute("TRUNCATE satindex_users CASCADE")
    }

    private fun user(subject: String = "alice", issuer: String = "https://accounts.google.com") =
        oidcLogin().idToken { it.issuer(issuer).subject(subject) }

    private fun body(version: Int = 0, total: Int = 20, item: String = "Arroz") =
        """{"date":"2026-01-01","btcPrice":300000,"version":$version,
            "items":[{"name":"$item","qty":2,"total":$total,"product":"Arroz","unit":"kg","packSize":1}]}"""

    private fun put(id: UUID, body: String, subject: String = "alice") =
        mvc.perform(put("/api/sync/receipts/$id").with(user(subject)).with(csrf())
            .contentType(MediaType.APPLICATION_JSON).content(body))

    @Test fun ownerIsolationAndCsrf() {
        val id = UUID.randomUUID()
        put(id, body()).andExpect(status().isOk)
        mvc.perform(get("/api/sync/receipts")).andExpect(status().isUnauthorized)
        mvc.perform(get("/api/sync/receipts").with(user("bob")))
            .andExpect(jsonPath("$.receipts.length()").value(0))
        mvc.perform(get("/api/sync/receipts").with(user("alice", "https://other.example")))
            .andExpect(jsonPath("$.receipts.length()").value(0))
        put(id, body(1), "bob").andExpect(status().isNotFound)
        mvc.perform(put("/api/sync/receipts/$id").with(user()).contentType(MediaType.APPLICATION_JSON)
            .content(body(1))).andExpect(status().isForbidden)
    }

    @Test fun creationAndUpdateCanBeRetriedWithoutDuplicating() {
        val id = UUID.randomUUID()
        put(id, body()).andExpect(status().isOk).andExpect(jsonPath("$.version").value(1))
        put(id, body()).andExpect(status().isOk).andExpect(jsonPath("$.version").value(1))
        put(id, body(1, 30)).andExpect(status().isOk).andExpect(jsonPath("$.version").value(2))
        put(id, body(1, 30)).andExpect(status().isOk).andExpect(jsonPath("$.version").value(2))
        put(id, body(1, 50)).andExpect(status().isConflict)
        mvc.perform(get("/api/sync/receipts").with(user()))
            .andExpect(jsonPath("$.receipts.length()").value(1))
            .andExpect(jsonPath("$.receipts[0].items[0].total").value(30))
    }

    @Test fun malformedDataCannotPartiallyUpdateANote() {
        val id = UUID.randomUUID()
        put(id, body()).andExpect(status().isOk)
        put(id, body(1).replace("\"packSize\":1", "\"packSize\":0"))
            .andExpect(status().isBadRequest)
        put(id, body(1).replace("2026-01-01", "2999-01-01"))
            .andExpect(status().isBadRequest)
        put(id, body(1).replace("\"items\":[", "\"items\":[null,"))
            .andExpect(status().isBadRequest)
        mvc.perform(get("/api/sync/receipts").with(user()))
            .andExpect(jsonPath("$.receipts[0].version").value(1))
            .andExpect(jsonPath("$.receipts[0].items.length()").value(1))
        mvc.perform(get("/api/sync/receipts?limit=0").with(user())).andExpect(status().isBadRequest)
        mvc.perform(get("/api/sync/receipts?limit=101").with(user())).andExpect(status().isBadRequest)
    }

    @Test fun listIsPaginatedAndNewDeviceReadsTheSavedNote() {
        repeat(3) { put(UUID.randomUUID(), body()).andExpect(status().isOk) }
        val first = mvc.perform(get("/api/sync/receipts?limit=2").with(user())).andExpect(status().isOk)
            .andExpect(jsonPath("$.receipts.length()").value(2)).andReturn()
        val json = mapper.readTree(first.response.contentAsString)
        val cursor = json.path("nextCursor").asText()
        mvc.perform(get("/api/sync/receipts?limit=2&cursor=$cursor").with(user()))
            .andExpect(jsonPath("$.receipts.length()").value(1))
            .andExpect(jsonPath("$.nextCursor").isEmpty)
    }

    @Test fun simultaneousEditsAllowOnlyOneWriter() {
        val id = UUID.randomUUID()
        put(id, body()).andExpect(status().isOk)
        val executor = Executors.newFixedThreadPool(2)
        try {
            val writes = listOf(30, 40).map { total -> Callable {
                put(id, body(1, total)).andReturn().response.status
            } }
            val statuses = executor.invokeAll(writes).map { it.get() }.sorted()
            assertEquals(listOf(200, 409), statuses)
            mvc.perform(get("/api/sync/receipts").with(user()))
                .andExpect(jsonPath("$.receipts[0].version").value(2))
                .andExpect(jsonPath("$.receipts[0].items.length()").value(1))
        } finally {
            executor.shutdownNow()
        }
    }

    @Test fun itemFailureRollsBackHeaderAndVersion() {
        val id = UUID.randomUUID()
        put(id, body()).andExpect(status().isOk)
        // A restrição temporária força uma falha após o UPDATE do cabeçalho.
        jdbc.execute("ALTER TABLE receipt_items ADD CONSTRAINT test_total CHECK (total < 30)")
        try {
            assertThrows(Exception::class.java) { put(id, body(1, 40)) }
            mvc.perform(get("/api/sync/receipts").with(user()))
                .andExpect(jsonPath("$.receipts[0].version").value(1))
                .andExpect(jsonPath("$.receipts[0].items[0].total").value(20))
        } finally {
            jdbc.execute("ALTER TABLE receipt_items DROP CONSTRAINT test_total")
        }
    }
}
