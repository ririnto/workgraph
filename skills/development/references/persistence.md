# Persistence

## Database test isolation

Give each test distinct keys or a separate schema so parallel tests can share a database without touching each other's rows.
Use transaction rollback when it covers the writes.
Skip teardown for data isolated in a disposable database that ends with the test JVM.
Avoid `deleteAll()`, unfiltered deletes, and table truncation for test setup or cleanup.
If cleanup is necessary, remove only the rows the test created.

## Choose the data access path

For JPA entities, prefer the project's `JpaRepository` over `JdbcTemplate`, `JdbcClient`, or direct SQL in production and tests.
Use the same preference for fixtures, assertions, and cleanup.
Keep direct SQL when the SQL itself is under test or when repository operations cannot preserve the required database behavior, such as an atomic claim with row locking.

## Spring Boot database tests

Choose the narrowest [Spring Boot test slice](https://docs.spring.io/spring-boot/reference/testing/spring-boot-applications.html) that exercises the behavior.

| Target | Test annotation |
| --- | --- |
| JPA mappings and repositories | `@DataJpaTest` |
| Spring Data JDBC repositories | `@DataJdbcTest` |
| Plain JDBC and SQL | `@JdbcTest` |

Let Spring Boot configure the `DataSource` and inject the repository or database client.
Avoid building a connection pool or `DataSource` by hand.
Use embedded PostgreSQL when a test depends on PostgreSQL behavior and the project supports it.
Load the full application context only when the test needs wiring outside the slice.

## Blocking JPA calls in Kotest

Activate the [Kotest Spring extension](https://kotest.io/docs/extensions/spring.html) for the spec or project.
Keep the test's blocking repository calls on the thread that owns the [Spring test transaction](https://docs.spring.io/spring-framework/reference/testing/testcontext-framework/tx.html).
Call them directly in the test body without nesting `runBlocking` or dispatching individual calls to `Dispatchers.IO`.
A coroutine can resume on another thread after suspension even when tests run sequentially.

Use `save` for ordinary setup.
Use [`saveAndFlush`](https://docs.spring.io/spring-data/jpa/docs/current/api/org/springframework/data/jpa/repository/JpaRepository.html) when the assertion needs pending SQL to run immediately, for example to check a database constraint.
Flushing does not commit the enclosing transaction.
Clear the persistence context before a read that must reach the database instead of returning the managed instance.

```kotlin
@DataJpaTest
@ApplyExtension(SpringExtension::class)
open class OrderRepositorySpec(
    private val orders: OrderRepository,
    private val entityManager: EntityManager,
) : FunSpec({
    test("persists the order reference") {
        val order = orders.saveAndFlush(Order(reference = "A17"))
        entityManager.clear()
        orders.findById(order.id).orElseThrow().reference shouldBe "A17"
    }
})
```

JPA test slices roll back each test by default.
When changing dispatchers or test lifecycle settings, verify that the transaction is active at the write and that a fresh transaction cannot see the row after rollback.

If a test must run blocking work on a separate thread, start and finish the whole transaction on that thread.
The caller's rollback does not cover it.
For example, use an injected transaction manager and explicitly roll back temporary writes.

```kotlin
withContext(Dispatchers.IO) {
    TransactionTemplate(transactionManager).executeWithoutResult { status ->
        status.setRollbackOnly()
        orders.saveAndFlush(Order(reference = "B42"))
    }
}
```
