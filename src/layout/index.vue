<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { ChatDotRound, DataAnalysis, Monitor, Tools } from '@element-plus/icons-vue'
import { apiBaseURL } from '../api/client'

const route = useRoute()
const activeMenu = computed(() => route.path)
const pageTitle = computed(() => String(route.meta.title || 'Humanoid AGI'))
</script>

<template>
  <el-container class="layout-container">
    <el-aside width="220px" class="layout-aside">
      <div class="layout-logo">Humanoid AGI</div>
      <el-menu
        router
        :default-active="activeMenu"
        background-color="#1e1e2d"
        text-color="#ffffff"
        active-text-color="#409eff"
        class="layout-menu"
      >
        <el-menu-item index="/dashboard">
          <el-icon><Monitor /></el-icon>
          <span>仪表盘</span>
        </el-menu-item>
        <el-menu-item index="/terminal">
          <el-icon><ChatDotRound /></el-icon>
          <span>交互终端</span>
        </el-menu-item>
        <el-menu-item index="/memory">
          <el-icon><DataAnalysis /></el-icon>
          <span>记忆中心</span>
        </el-menu-item>
        <el-menu-item index="/tools">
          <el-icon><Tools /></el-icon>
          <span>工具管理</span>
        </el-menu-item>
      </el-menu>
    </el-aside>

    <el-container>
      <el-header class="layout-header">
        <div class="layout-title">{{ pageTitle }}</div>
        <div class="layout-user">
          <el-tag effect="plain">接口 {{ apiBaseURL }}</el-tag>
          <span>管理员</span>
        </div>
      </el-header>
      <el-main class="layout-main">
        <router-view />
      </el-main>
    </el-container>
  </el-container>
</template>

<style scoped>
.layout-container {
  height: 100vh;
  border: none;
}

.layout-aside {
  background-color: #1e1e2d;
  color: #ffffff;
  border: none;
}

.layout-logo {
  height: 60px;
  display: flex;
  align-items: center;
  padding: 0 20px;
  color: #ffffff;
  font-size: 18px;
  font-weight: 700;
}

.layout-menu {
  border-right: none;
}

.layout-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 60px;
  padding: 0 24px;
  background-color: #ffffff;
  border-bottom: 1px solid #ebeef5;
}

.layout-title {
  color: #1f2937;
  font-size: 16px;
  font-weight: 700;
}

.layout-user {
  display: flex;
  align-items: center;
  gap: 12px;
  color: #606266;
}

.layout-main {
  padding: 24px;
  overflow: auto;
  background-color: #f5f7fa;
}
</style>
