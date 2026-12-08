package io.github.pgatzka.worklane.security;

import io.github.pgatzka.worklane.api.ErrorCode;
import io.github.pgatzka.worklane.api.Refusal;
import io.github.pgatzka.worklane.users.UserService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.client.registration.InMemoryClientRegistrationRepository;
import org.springframework.security.oauth2.core.AuthorizationGrantType;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.intercept.AuthorizationFilter;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.security.web.savedrequest.HttpSessionRequestCache;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.AndRequestMatcher;
import org.springframework.security.web.util.matcher.NegatedRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.web.servlet.HandlerExceptionResolver;

import java.io.IOException;

import static org.springframework.http.HttpMethod.GET;

@Configuration(proxyBeanMethods = false)
class SecurityConfiguration {

    private static final String REGISTRATION = "keycloak";

    private static final String KEYCLOAK = "/oauth2/authorization/" + REGISTRATION;

    private static final RequestMatcher API = PathPatternRequestMatcher.withDefaults().matcher("/api/**");

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http, KeycloakProperties keycloak, UserService users,
                                            @Qualifier("handlerExceptionResolver") HandlerExceptionResolver errors) {
        return http
                .authorizeHttpRequests(requests -> requests
                        .requestMatchers("/error", "/favicon.svg", "/assets/**", "/actuator/health",
                                SignInFailureHandler.PAGE).permitAll()
                        .anyRequest().authenticated())
                .oauth2Login(login -> login
                        // Straight to Keycloak, without a page of this app.
                        .loginPage(KEYCLOAK)
                        .userInfoEndpoint(userInfo -> userInfo.oidcUserService(new AccountLoader(users)))
                        .failureHandler(new SignInFailureHandler()))
                .logout(logout -> logout
                        .logoutUrl("/sign-out")
                        .logoutSuccessHandler(new KeycloakSignOut(keycloak)))
                .exceptionHandling(exceptions -> exceptions
                        .authenticationEntryPoint((request, response, exception) ->
                                refuse(request, response, ErrorCode.NOT_SIGNED_IN, KEYCLOAK, errors))
                        .accessDeniedHandler((request, response, exception) ->
                                refuse(request, response, ErrorCode.FORBIDDEN, "/", errors)))
                .requestCache(cache -> cache.requestCache(pagesOnly()))
                .csrf(csrf -> csrf
                        .csrfTokenRepository(CookieCsrfTokenRepository.withHttpOnlyFalse())
                        .csrfTokenRequestHandler(plainToken()))
                .addFilterBefore(new ActiveAccountFilter(users), AuthorizationFilter.class)
                .build();
    }

    /**
     * The endpoints are named instead of discovered, so that the app starts
     * without Keycloak.
     */
    @Bean
    ClientRegistrationRepository clientRegistrationRepository(KeycloakProperties keycloak) {
        return new InMemoryClientRegistrationRepository(ClientRegistration.withRegistrationId(REGISTRATION)
                .clientId(keycloak.clientId())
                .clientSecret(keycloak.clientSecret())
                .authorizationGrantType(AuthorizationGrantType.AUTHORIZATION_CODE)
                .redirectUri("{baseUrl}/login/oauth2/code/{registrationId}")
                .scope("openid", "profile")
                .issuerUri(keycloak.issuer())
                .authorizationUri(keycloak.endpoint("auth"))
                .tokenUri(keycloak.endpoint("token"))
                .jwkSetUri(keycloak.endpoint("certs"))
                .userNameAttributeName("sub")
                .build());
    }

    /** The API answers with an error and never redirects; a page leads to another one. */
    private static void refuse(HttpServletRequest request, HttpServletResponse response, ErrorCode code, String page,
                               HandlerExceptionResolver errors) throws IOException {
        if (API.matches(request)) {
            errors.resolveException(request, response, null, new Refusal(code));
        } else {
            response.sendRedirect(page);
        }
    }

    /** After the sign-in the browser returns to the page it asked for, never to the API. */
    private static HttpSessionRequestCache pagesOnly() {
        var cache = new HttpSessionRequestCache();
        cache.setRequestMatcher(new AndRequestMatcher(
                PathPatternRequestMatcher.withDefaults().matcher(GET, "/**"), new NegatedRequestMatcher(API)));
        cache.setMatchingRequestParameterName(null);
        return cache;
    }

    /**
     * Accepts the token as it is in the cookie, from a header or a form, and
     * writes the cookie with every answer that lacks one. The token is never
     * part of a page, so it needs no masking against BREACH.
     */
    private static CsrfTokenRequestAttributeHandler plainToken() {
        var handler = new CsrfTokenRequestAttributeHandler();
        handler.setCsrfRequestAttributeName(null);
        return handler;
    }

}
