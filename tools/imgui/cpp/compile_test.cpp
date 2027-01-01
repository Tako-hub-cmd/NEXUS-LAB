// Builds every exported scene and runs two frames without a graphics backend.
#include <cstdio>
#include "nexus_ui.h"

int main() {
    ImGui::CreateContext();
    nexus::apply_theme();
    ImGuiIO& io = ImGui::GetIO();
    io.IniFilename = nullptr;
    io.DisplaySize = ImVec2(1280, 760);
    io.BackendFlags |= ImGuiBackendFlags_RendererHasTextures;
    struct { const char* name; void (*render)(); } scenes[] = {{"internal", nexus::render_internal}, {"external", nexus::render_external}, {"shell", nexus::render_shell}};
    int failed = 0;
    for (auto& s : scenes) {
        for (int i = 0; i < 2; i++) {
            io.DeltaTime = 1.0f / 60.0f;
            ImGui::NewFrame();
            s.render();
            ImGui::Render();
        }
        const ImDrawData* d = ImGui::GetDrawData();
        std::printf("%s: %d vertices\n", s.name, d->TotalVtxCount);
        failed |= d->TotalVtxCount < 1000;
    }
    ImGui::DestroyContext();
    return failed;
}
