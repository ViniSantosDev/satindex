package br.com.vinisantosdev.satindex
import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.runApplication

@SpringBootApplication
class Application

fun main(args: Array<String>) = runApplication<Application>(*args).let { Unit }
