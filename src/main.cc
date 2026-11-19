#include <drogon/drogon.h>
#include <cstdlib>
#include <iostream>
#include <string>

int main() {
    std::cout << "Starting TaskFlow C++ Backend Server..." << std::endl;

    // Load Drogon configuration (populated at startup by entrypoint.sh)
    drogon::app().loadConfigFile("./config/config.json");

    const char *portEnv = std::getenv("PORT");
    std::string portStr = portEnv ? portEnv : "7860";
    std::cout << "Server running on http://0.0.0.0:" << portStr << std::endl;

    // Run HTTP Server event loop
    drogon::app().run();

    return 0;
}
