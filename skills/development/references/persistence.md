# Persistence

## Database test isolation

Give each test distinct keys or a separate schema so parallel tests can share a database without touching each other's rows.
Use transaction rollback when it covers the writes.
Skip teardown for data isolated in a disposable database that ends with the test JVM.
Avoid `deleteAll()`, unfiltered deletes, and table truncation for test setup or cleanup.
If cleanup is necessary, remove only the rows the test created.

## Choose the data access path

For JPA entities, prefer existing domain operations and standard `JpaRepository` methods in production and tests, including fixture setup, assertions and cleanup.
Before using `sql.update` or a named JDBC update to change state or timestamps, check whether a domain operation can express the change.
For fixtures, create the entity with the required values and save it when possible.

| Query requirement | Repository API |
| --- | --- |
| Fixed filters | Derived query |
| Subset of mapped properties | [Closed projection](https://docs.spring.io/spring-data/jpa/reference/repositories/projections.html) |
| Dynamic filters | Compose [`Specification`](https://docs.spring.io/spring-data/jpa/reference/jpa/specifications.html) predicates. |
| Projection or pagination of those results | Fluent `JpaSpecificationExecutor.findBy` |

Use these options for new code and migrate existing JDBC CRUD and handwritten JPQL or native SQL in `@Query` when they preserve behavior.
Declaring a handwritten `@Query` on a `JpaRepository` method does not complete the migration.
Do not invent a mapping or hide SQL behind a wrapper.
Verify that the replacement preserves:

- Result order, pagination and projection shape
- Query count
- Transaction visibility and tenant scope
- Concurrency guarantees

Keep direct `EntityManager` access out of application code and tests when a repository query, projection, or lock expresses the operation.
In production, isolate unavoidable direct access in a custom repository implementation and document the database behavior it preserves.
Keep a handwritten query when testing SQL itself or when repository operations cannot preserve transaction boundaries, locking, atomicity or database-specific behavior.
Explain the concrete need, such as checking an unmapped value written by a trigger or claiming a row in one atomic conditional update.

## Create and change entities

Use the entity's constructor or factory to create a valid instance.
Apply business changes through the method that enforces the rule.
For example, call `order.cancel()` when cancellation must reject shipped orders.
Assign simple values directly when the entity allows it and no rule or side effect is bypassed.

Use the same creation and change paths in tests.
Keep persistence and transaction handling outside the entity.
Avoid reflection, test-only setters, and bulk updates that skip the behavior under test.
If a test needs an invalid or legacy row that the domain cannot create, isolate that setup in the persistence test and explain why.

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

A lookup by ID may return the same managed object.
To verify stored values, use an existing projection or a [query by example](https://docs.spring.io/spring-data/jpa/reference/repositories/query-by-example.html) with independently supplied expectations.
Check which fields the example matches, including non-null defaults.
Avoid routine [`EntityManager.clear()`](https://jakarta.ee/specifications/persistence/3.2/apidocs/jakarta.persistence/jakarta/persistence/EntityManager.html#clear()) calls.
They detach every managed entity and discard unflushed changes.
Use direct access in a persistence test only when the persistence context itself is under test, such as reloading a flushed graph after detachment.

```kotlin
@DataJpaTest
@ApplyExtension(SpringExtension::class)
open class OrderRepositorySpec(
    private val orders: OrderRepository,
) : FunSpec({
    test("persists the order reference") {
        val order = orders.saveAndFlush(Order(reference = "A17"))
        orders.exists(Example.of(Order(id = order.id, reference = "A17"))).shouldBeTrue()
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
