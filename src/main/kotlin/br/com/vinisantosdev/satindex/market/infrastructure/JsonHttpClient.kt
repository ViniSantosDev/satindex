package br.com.vinisantosdev.satindex.market.infrastructure

import com.fasterxml.jackson.databind.JsonNode
import com.fasterxml.jackson.databind.ObjectMapper
import org.springframework.stereotype.Component
import java.net.URI
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import java.time.Duration

@Component
class JsonHttpClient(private val mapper: ObjectMapper) {
    private val client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build()

    fun get(url: String, headers: Map<String, String> = emptyMap()): JsonNode {
        val uri = URI.create(url)
        val builder = HttpRequest.newBuilder(uri).timeout(Duration.ofSeconds(12))
            .header("Accept", "application/json")
        headers.forEach { (name, value) -> builder.header(name, value) }
        val response = client.send(builder.GET().build(), HttpResponse.BodyHandlers.ofString())
        check(response.statusCode() == 200) { "API externa: HTTP ${response.statusCode()} em ${uri.host}" }
        return mapper.readTree(response.body())
    }
}
