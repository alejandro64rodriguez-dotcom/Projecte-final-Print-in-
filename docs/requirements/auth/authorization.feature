Feature: Autorización y control de permisos

  Scenario: Acceso a funcionalidades públicas
    Given un visitante sin autenticar
    When accede al catálogo o al personalizador
    Then el sistema permite el acceso

  Scenario: Acceso a funcionalidades privadas sin sesión
    Given un visitante sin autenticar
    When intenta acceder a una funcionalidad privada
    Then el sistema solicita autenticación
    And la API devuelve el código HTTP 401

  Scenario: Acceso a recursos propios
    Given un usuario autenticado
    When solicita acceder a sus propios datos
    Then el sistema permite el acceso

  Scenario: Acceso a recursos de otro usuario
    Given un usuario autenticado
    When intenta acceder a los datos privados de otro usuario
    Then el sistema deniega el acceso

  Scenario: Acceso administrativo autorizado
    Given un usuario con rol "admin"
    And una sesión válida con MFA verificado
    When accede al panel administrativo
    Then el sistema permite el acceso

  Scenario: Acceso administrativo no autorizado
    Given un usuario con rol "user"
    When intenta acceder a una funcionalidad administrativa
    Then el sistema deniega el acceso
    And la API devuelve el código HTTP 403
    And registra el evento de seguridad

  Scenario: Escalada de privilegios
    Given un usuario con rol "user"
    When intenta modificar su propio rol a "admin"
    Then el sistema rechaza la operación
    And conserva su rol original
    And registra el intento

  Scenario: Asignación legítima del rol administrador
    Given una operación privilegiada autorizada
    When se asigna el rol "admin" a un usuario
    Then el sistema actualiza su rol
    And registra el cambio

  Scenario: Intento de eludir las restricciones del frontend
    Given un usuario sin los permisos necesarios
    When realiza una petición directa a la API
    Then el backend deniega la operación

  Scenario: Acceso directo a datos protegidos
    Given un usuario sin los permisos necesarios
    When intenta consultar directamente datos de Supabase
    Then las políticas RLS y los permisos de base de datos impiden el acceso