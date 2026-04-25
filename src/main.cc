#include <drogon/drogon.h>
#include <iostream>

int main() {
    std::cout << "Starting TaskFlow C++ Backend Server..." << std::endl;
    
    // Load Drogon configuration
    drogon::app().loadConfigFile("./config/config.json");
    
    std::cout << "Server running on http://0.0.0.0:8080" << std::endl;
    
    // Run HTTP Server event loop
    drogon::app().run();
    
    return 0;
}
