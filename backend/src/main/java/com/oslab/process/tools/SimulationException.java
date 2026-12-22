package com.oslab.process.tools;

import org.springframework.http.HttpStatus;

public class SimulationException extends RuntimeException {
    private final HttpStatus status;

    public SimulationException(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }

    public HttpStatus status() {
        return status;
    }
}
